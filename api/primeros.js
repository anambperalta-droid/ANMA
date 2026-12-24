/**
 * ANMA Hub — /api/primeros  (solo admin)
 *
 * La bandeja de las solicitudes de /primeros.
 *
 *   GET   → la lista completa, la mas nueva arriba
 *   POST  → { id, estado?, notas? } para mover una de estado o anotarle algo
 *   POST  → { accion: 'cargar-datos', id, entidad, filas, dryRun } para dejarle
 *           el catalogo o la cartera de clientes cargados ANTES de que entre
 *
 * Lo de cargar los datos es la promesa central del programa, y no habia forma
 * de cumplirla: la RLS de anma_user_data deja que un admin LEA cualquier
 * workspace pero no que lo escriba. Esto entra con service role.
 *
 * La unica cuenta que puede tocar es la de la persona que mando ESA solicitud,
 * resuelta por su mail. No hay un selector de workspaces en ningun lado: no se
 * puede elegir mal y pisarle el catalogo a un cliente que paga.
 *
 * Fusiona, no reemplaza: lo que ya estaba se mantiene, lo que coincide por
 * nombre se actualiza y lo nuevo se agrega. Con dryRun devuelve la cuenta sin
 * escribir, para poder mirarla antes de apretar.
 *
 * Por que un endpoint y no leer la tabla desde el panel: `programa_primeros`
 * tiene RLS prendida y sin politicas, y ademas REVOKE para anon y
 * authenticated. O sea que con la anon key no se llega ni con la sesion de
 * Ana. Es a proposito: son datos de contacto de gente que todavia no es
 * cliente y no tienen por que viajar al navegador de nadie mas. El unico que
 * entra es este endpoint, con service role, despues de verificar que el JWT
 * sea de un admin.
 *
 * Si la tabla todavia no existe (el SQL no se corrio), contesta ok con la
 * lista vacia y `pendiente: true`, para que el panel pueda decir que falta
 * correrlo en vez de mostrar un error rojo sin explicacion.
 */

import { createClient } from '@supabase/supabase-js'
import { applyCors } from './_cors.js'
import { requireAdmin } from './_admin-auth.js'
import { supabaseUrl, supabaseServiceKey } from './_env.js'
import { mergeEntidades, nameKeyDe } from '../src/lib/importMerge.js'

const ESTADOS = ['nuevo', 'contactado', 'adentro', 'descartado']
/** Las mismas cuatro que importa el Importador de la app. */
const ENTIDADES = ['clients', 'suppliers', 'products', 'insumos']
const SITE_KEY = 'anma-pro'
const MAX_FILAS = 2000
const MAX_NOTAS = 1000
/** La tabla no existe todavia. */
const SIN_TABLA = '42P01'

export default async function handler(req, res) {
  applyCors(req, res, 'GET, POST, OPTIONS')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (!['GET', 'POST'].includes(req.method)) {
    return res.status(405).json({ ok: false, message: 'Method not allowed' })
  }

  const user = await requireAdmin(req, res)
  if (!user) return

  const key = supabaseServiceKey()
  if (!key) {
    return res.status(500).json({ ok: false, message: 'Vercel: falta SUPABASE_SERVICE_ROLE_KEY' })
  }
  const supa = createClient(supabaseUrl(), key)

  try {
    // ── Leer ────────────────────────────────────────────────────────────
    if (req.method === 'GET') {
      const { data, error } = await supa
        .from('programa_primeros')
        .select('id, created_at, nombre, negocio, email, whatsapp, rubro, intereses, miniapps, desafio, estado, notas')
        .order('created_at', { ascending: false })
        .limit(300)

      if (error) {
        if (error.code === SIN_TABLA) {
          return res.status(200).json({ ok: true, rows: [], pendiente: true })
        }
        throw new Error(error.message)
      }
      return res.status(200).json({ ok: true, rows: data || [] })
    }

    // ── Cargarle los datos ──────────────────────────────────────────────
    if (req.body?.accion === 'cargar-datos') {
      return await cargarDatos(req, res, supa)
    }

    // ── Escribir ────────────────────────────────────────────────────────
    const { id, estado, notas } = req.body || {}
    if (!id) return res.status(400).json({ ok: false, message: 'Falta el id.' })

    const cambios = {}
    if (estado !== undefined) {
      if (!ESTADOS.includes(estado)) {
        return res.status(400).json({ ok: false, message: 'Estado inválido.' })
      }
      cambios.estado = estado
    }
    if (notas !== undefined) {
      cambios.notas = String(notas || '').trim().slice(0, MAX_NOTAS) || null
    }
    if (!Object.keys(cambios).length) {
      return res.status(400).json({ ok: false, message: 'No hay nada para cambiar.' })
    }

    const { data, error } = await supa
      .from('programa_primeros')
      .update(cambios)
      .eq('id', id)
      .select('id, estado, notas')
      .single()

    if (error) throw new Error(error.message)
    return res.status(200).json({ ok: true, row: data })
  } catch (e) {
    console.error('[primeros]', e?.message || e)
    return res.status(500).json({ ok: false, message: e?.message || 'No se pudo leer la lista.' })
  }
}

/**
 * Busca el usuario por mail. supabase-js no tiene búsqueda por email en el
 * admin API, así que se recorren las páginas. Con la cantidad de cuentas de
 * ANMA alcanza de sobra; si algún día son miles, esto pide una función SQL.
 */
async function buscarUsuarioPorEmail(supa, email) {
  const buscado = String(email || '').toLowerCase().trim()
  if (!buscado) return null
  for (let page = 1; page <= 5; page++) {
    const { data, error } = await supa.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw new Error(error.message)
    const lista = data?.users || []
    const match = lista.find(u => String(u.email || '').toLowerCase().trim() === buscado)
    if (match) return match
    if (lista.length < 1000) break
  }
  return null
}

async function cargarDatos(req, res, supa) {
  const { id, entidad, filas, dryRun } = req.body || {}

  if (!id) return res.status(400).json({ ok: false, message: 'Falta la solicitud.' })
  if (!ENTIDADES.includes(entidad)) {
    return res.status(400).json({ ok: false, message: 'No sé qué cargar.' })
  }
  if (!Array.isArray(filas) || !filas.length) {
    return res.status(400).json({ ok: false, message: 'No hay filas para cargar.' })
  }
  if (filas.length > MAX_FILAS) {
    return res.status(400).json({ ok: false, message: `Son demasiadas de una vez (máximo ${MAX_FILAS}).` })
  }

  // 1. De qué solicitud estamos hablando.
  const { data: sol, error: eSol } = await supa
    .from('programa_primeros')
    .select('id, nombre, negocio, email')
    .eq('id', id)
    .single()
  if (eSol || !sol) {
    return res.status(404).json({ ok: false, message: 'No encontré esa solicitud.' })
  }

  // 2. Su cuenta. Si todavía no la creó, no hay dónde cargar nada.
  const usuario = await buscarUsuarioPorEmail(supa, sol.email)
  if (!usuario) {
    return res.status(409).json({
      ok: false,
      message: `${sol.nombre || 'Esa persona'} todavía no creó la cuenta con ${sol.email}. Mandale el acceso primero.`,
    })
  }
  // workspaces.id ES el id del usuario: esta tabla no tiene owner_id.
  const wsId = usuario.id

  // 3. Lo que ya tiene guardado.
  const { data: fila, error: eData } = await supa
    .from('anma_user_data')
    .select('data')
    .eq('user_id', wsId)
    .eq('site_key', SITE_KEY)
    .maybeSingle()
  if (eData) throw new Error(eData.message)

  const blob = (fila && fila.data) || {}
  const actual = Array.isArray(blob[entidad]) ? blob[entidad] : []

  // 4. Fusionar con la misma regla que usa la app.
  const ts = Date.now()
  let semilla = ts
  const fusion = mergeEntidades(actual, filas, {
    nameKey: nameKeyDe(entidad),
    supplierList: Array.isArray(blob.suppliers) ? blob.suppliers : null,
    ts,
    nextId: () => { semilla += 1; return semilla },
  })

  const resumen = {
    negocio: sol.negocio || sol.nombre,
    email: sol.email,
    tenia: actual.length,
    nuevos: fusion.nuevos,
    actualizados: fusion.actualizados,
    omitidos: fusion.omitidos,
    queda: fusion.lista.length,
  }

  if (dryRun) return res.status(200).json({ ok: true, dryRun: true, ...resumen })

  // 5. Escribir. Solo la entidad que se cargó: el resto del blob queda igual.
  const { error: eUp } = await supa
    .from('anma_user_data')
    .upsert({
      user_id: wsId,
      site_key: SITE_KEY,
      data: { ...blob, [entidad]: fusion.lista },
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,site_key' })
  if (eUp) throw new Error(eUp.message)

  return res.status(200).json({ ok: true, ...resumen })
}
