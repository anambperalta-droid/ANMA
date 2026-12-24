/**
 * ANMA Hub — /api/primeros  (solo admin)
 *
 * La bandeja de las solicitudes de /primeros.
 *
 *   GET   → la lista completa, la mas nueva arriba
 *   POST  → { id, estado?, notas? } para mover una de estado o anotarle algo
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

const ESTADOS = ['nuevo', 'contactado', 'adentro', 'descartado']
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
