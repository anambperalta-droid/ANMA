/**
 * ANMA Hub — POST /api/testing-signup
 *
 * La inscripción al programa "Fundadores" (/primeros en la URL y en los
 * registros: el nombre visible cambió, el id no). Es el único endpoint
 * público sin token: lo llama una página estática desde el navegador de
 * alguien que todavía no tiene cuenta.
 *
 * Hace dos cosas y ninguna puede romper a la otra:
 *   1. Guarda la inscripción en `programa_primeros` con service role.
 *   2. Avisa a Ana por mail con los datos listos para contestar.
 *
 * Si la tabla todavía no existe (el SQL no se corrió), igual manda el mail y
 * responde ok: la persona ya dejó sus datos y no tiene por qué enterarse de
 * una migración pendiente. La respuesta dice `stored:false` para que se vea
 * en los logs.
 *
 * Después de esto, la página abre WhatsApp con el mensaje escrito: el
 * formulario deja el registro y el chat arranca la conversación.
 *
 * Anti-abuso, sin infraestructura extra:
 *   - honeypot (`web`): si viene con algo, es un bot — respondemos ok y nada más
 *   - validación de largo y formato de cada campo
 *   - el índice único por email en la tabla evita la misma inscripción dos veces
 *   - tope de inscripciones por IP en 24h, contado en la misma tabla
 *
 * Por que el tope: este endpoint es publico y CORS no lo protege. El header
 * Access-Control-Allow-Origin le impide a OTRA pagina leer la respuesta desde
 * el navegador de un tercero, pero no impide la llamada: un script con curl
 * la hace igual y ni mira el header. Lo que hay que cuidar no es la tabla
 * —una fila de texto no cuesta nada— sino la cuota de EmailJS, que son 200
 * mails por mes compartidos con TODO lo demas que manda la app. Sin tope,
 * alguien con el URL quema el mes de Ana en un rato y los avisos de pago
 * dejan de salir. Por eso el mail se saltea cuando la inscripcion es repetida
 * o viene de una IP que ya mando varias.
 */

import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { applyCors } from './_cors.js'
import { notifyAdmin } from './_admin-notify.js'
import { supabaseUrl, supabaseServiceKey } from './_env.js'

const MAX = { nombre: 100, negocio: 100, email: 150, whatsapp: 24, rubro: 40, desafio: 550 }
const RUBROS = ['indumentaria', 'tecnologia', 'decoracion', 'almacen', 'servicios', 'otro']
const ADMIN_PATH = 'https://anmahub.com/app/admin'
/** Cuantas inscripciones acepta una misma IP por dia. */
const TOPE_POR_IP = 5

/**
 * La IP no se guarda: se guarda un hash. Alcanza para contar cuantas vino de
 * la misma punta sin tener el dato de nadie en una tabla.
 */
function hashIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
  const ip = fwd || req.socket?.remoteAddress || ''
  if (!ip) return null
  return createHash('sha256').update('anma-primeros|' + ip).digest('hex').slice(0, 32)
}

const limpiar = (v, max) => String(v == null ? '' : v).trim().slice(0, max)

/** Los formatos argentinos que la gente escribe de verdad: +54, el 0, el 15. */
function toWaE164(raw) {
  let d = String(raw || '').replace(/\D/g, '')
  if (!d) return ''
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('54')) d = d.slice(2)
  if (d.startsWith('0')) d = d.slice(1)
  if (d.startsWith('9') && d.length > 10) d = d.slice(1)
  if (d.length > 10) {
    for (const corte of [2, 3, 4]) {
      if (d.slice(corte, corte + 2) === '15' && d.length - 2 === 10) {
        d = d.slice(0, corte) + d.slice(corte + 2)
        break
      }
    }
  }
  return '549' + d
}

export default async function handler(req, res) {
  applyCors(req, res)
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method not allowed' })

  try {
    const b = req.body || {}

    // Honeypot: un campo que una persona no ve y un bot completa.
    if (limpiar(b.web, 50)) return res.status(200).json({ ok: true, stored: false })

    const nombre   = limpiar(b.nombre, MAX.nombre)
    const negocio  = limpiar(b.negocio, MAX.negocio)
    const email    = limpiar(b.email, MAX.email).toLowerCase()
    const waRaw    = limpiar(b.whatsapp, MAX.whatsapp)
    const rubro    = limpiar(b.rubro, MAX.rubro).toLowerCase()
    const desafio  = limpiar(b.desafio, MAX.desafio)
    const lista = (v) => (Array.isArray(v) ? v.slice(0, 12).map((x) => limpiar(x, 40)).filter(Boolean) : [])
    const intereses = lista(b.intereses)
    // Con qué mini apps arrancaría, según el simulador de /primeros.
    const miniapps = lista(b.miniapps).filter((m) => ['stock', 'compras', 'entregas'].includes(m))

    if (!nombre)  return res.status(400).json({ ok: false, message: 'Indicá tu nombre.' })
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return res.status(400).json({ ok: false, message: 'Revisá el email.' })
    }
    const whatsapp = toWaE164(waRaw)
    // 549 + 10 digitos = 13. Con 12 entra un numero de un digito de menos.
    if (whatsapp.replace(/\D/g, '').length < 13) {
      return res.status(400).json({ ok: false, message: 'Revisá el WhatsApp: incluí el código de área.' })
    }
    if (rubro && !RUBROS.includes(rubro)) {
      return res.status(400).json({ ok: false, message: 'Rubro inválido.' })
    }

    // ── 1. Guardar ───────────────────────────────────────────────────────
    let stored = false
    let storeError = null
    let repetida = false     // ya estaba en la lista, o la IP ya mando varias
    const url = supabaseUrl()
    const key = supabaseServiceKey()
    const ipHash = hashIp(req)

    if (url && key) {
      try {
        const supa = createClient(url, key)

        // Tope por IP. Si la tabla todavia no existe, el count falla y se
        // sigue de largo: la pagina tiene que andar antes de correr el SQL.
        if (ipHash) {
          const desde = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
          const { count, error: errCount } = await supa
            .from('programa_primeros')
            .select('id', { count: 'exact', head: true })
            .eq('ip_hash', ipHash)
            .gte('created_at', desde)
          if (!errCount && (count || 0) >= TOPE_POR_IP) {
            console.warn('[testing-signup] tope por IP alcanzado')
            // Nada que avisar y nada que guardar. Para quien manda esto se ve
            // igual que un exito: no hay informacion que sacarle al endpoint.
            return res.status(200).json({ ok: true, stored: false })
          }
        }

        const { error } = await supa.from('programa_primeros').insert({
          ip_hash: ipHash,
          nombre,
          negocio: negocio || null,
          email,
          whatsapp,
          rubro: rubro || null,
          intereses: intereses.length ? intereses : null,
          miniapps: miniapps.length ? miniapps : null,
          desafio: desafio || null,
          referrer: limpiar(req.headers.referer, 300) || null,
          estado: 'nuevo',
        })
        if (error) {
          // 23505 = ya se había inscripto con ese mail. No es un error para
          // quien lo manda: ya está en la lista.
          if (error.code === '23505') { stored = true; repetida = true }
          else storeError = `${error.code || ''} ${error.message || ''}`.trim()
        } else {
          stored = true
        }
      } catch (e) {
        storeError = e?.message || String(e)
      }
    } else {
      storeError = 'faltan env vars de Supabase'
    }

    if (storeError) console.error('[testing-signup] no se pudo guardar —', storeError)

    // ── 2. Avisar a Ana ──────────────────────────────────────────────────
    // Si ya estaba inscripta, no se manda otro mail: el dato ya lo tiene y
    // cada mail sale de la cuota compartida.
    if (repetida) return res.status(200).json({ ok: true, stored: true })

    const cuando = new Date().toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' })
    const waLink = `https://wa.me/${whatsapp}`
    await notifyAdmin({
      subject: `Inscripción al programa — ${negocio || nombre}`,
      headline: 'Alguien quiere entrar al programa Fundadores',
      body: [
        `Nombre: ${nombre}`,
        `Negocio: ${negocio || '(no lo puso)'}`,
        `Email: ${email}`,
        `WhatsApp: +${whatsapp}`,
        `Rubro: ${rubro || '(no lo puso)'}`,
        `Quiere organizar: ${intereses.length ? intereses.join(', ') : '(no marcó nada)'}`,
        `Arrancaría con: ${miniapps.length ? 'central + ' + miniapps.join(' + ') : 'la central sola'}`,
        '',
        `Lo que más le cuesta hoy:`,
        desafio || '(no escribió nada)',
        '',
        `Escribirle: ${waLink}`,
        `Fecha: ${cuando}`,
        stored ? '' : 'OJO: no se pudo guardar en la base. Estos datos están solo en este mail.',
      ].filter(Boolean).join('\n'),
      ctaUrl: ADMIN_PATH,
    }).catch(() => { /* el mail nunca bloquea la inscripción */ })

    return res.status(200).json({ ok: true, stored })
  } catch (e) {
    console.error('[testing-signup] Exception', e?.message || e)
    return res.status(500).json({ ok: false, message: 'No pude guardar tu solicitud. Mandámela por WhatsApp y la tomo por ahí.' })
  }
}
