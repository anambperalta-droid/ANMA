/**
 * ANMA Hub — POST /api/testing-signup
 *
 * La inscripción al programa "Los primeros" (/primeros). Es el único endpoint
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
 */

import { createClient } from '@supabase/supabase-js'
import { applyCors } from './_cors.js'
import { notifyAdmin } from './_admin-notify.js'
import { supabaseUrl, supabaseServiceKey } from './_env.js'

const MAX = { nombre: 100, negocio: 100, email: 150, whatsapp: 24, rubro: 40, desafio: 550 }
const RUBROS = ['indumentaria', 'tecnologia', 'decoracion', 'almacen', 'servicios', 'otro']
const ADMIN_PATH = 'https://anmahub.com/app/admin'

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

    if (!nombre)  return res.status(400).json({ ok: false, message: 'Falta tu nombre.' })
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return res.status(400).json({ ok: false, message: 'Revisá el email.' })
    }
    const whatsapp = toWaE164(waRaw)
    if (whatsapp.replace(/\D/g, '').length < 12) {
      return res.status(400).json({ ok: false, message: 'Revisá el WhatsApp: con código de área y sin el 15.' })
    }
    if (rubro && !RUBROS.includes(rubro)) {
      return res.status(400).json({ ok: false, message: 'Rubro inválido.' })
    }

    // ── 1. Guardar ───────────────────────────────────────────────────────
    let stored = false
    let storeError = null
    const url = supabaseUrl()
    const key = supabaseServiceKey()

    if (url && key) {
      try {
        const supa = createClient(url, key)
        const { error } = await supa.from('programa_primeros').insert({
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
          if (error.code === '23505') stored = true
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
    const cuando = new Date().toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' })
    const waLink = `https://wa.me/${whatsapp}`
    await notifyAdmin({
      subject: `Inscripción al programa — ${negocio || nombre}`,
      headline: 'Alguien quiere entrar a Los primeros',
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
    return res.status(500).json({ ok: false, message: 'No pudimos guardar tu inscripción. Escribinos por WhatsApp y lo resolvemos.' })
  }
}
