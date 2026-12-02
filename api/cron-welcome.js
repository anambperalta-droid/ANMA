/* ─────────────────────────────────────────
   ANMA Hub — Cron del mail de bienvenida
   ─────────────────────────────────────────
   Manda la bienvenida a quien se registró hace más de una hora y todavía no
   la recibió. La lógica vive en api/_welcome.js; acá solo está el disparador.

   Cada cuánto corre lo decide vercel.json. En plan Hobby los crons admiten
   una sola corrida por día, así que el mismo trabajo lo repite el cron diario
   (api/cron-daily.js) como red: en el peor caso el mail sale a la mañana
   siguiente, nunca se pierde.

   Env vars (las mismas del cron diario):
     VITE_SUPABASE_URL · SUPABASE_SERVICE_ROLE_KEY
     VITE_EMAILJS_SYS_SERVICE · VITE_EMAILJS_SYS_PUBLIC_KEY · VITE_EMAILJS_SYS_TPL
     VITE_EMAILJS_SYS_PRIVATE_KEY (opcional) · CRON_SECRET · VITE_BOOKING_URL
──────────────────────────────────────── */

import { createClient } from '@supabase/supabase-js'
import { enviarBienvenidasPendientes } from './_welcome.js'

const APP_URL = 'https://anmahub.com'

async function sendSystemEmail({ toEmail, subject, headline, body, ctaUrl }) {
  const svc = process.env.VITE_EMAILJS_SYS_SERVICE
  const pub = process.env.VITE_EMAILJS_SYS_PUBLIC_KEY
  const tpl = process.env.VITE_EMAILJS_SYS_TPL
              || process.env.VITE_EMAILJS_SYS_TPL_TRIAL
              || process.env.VITE_EMAILJS_SYS_TPL_SIGNUP
  const priv = process.env.VITE_EMAILJS_SYS_PRIVATE_KEY

  if (!svc || !pub || !tpl || !toEmail) return { ok: false, reason: 'missing_env' }

  try {
    const resp = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: svc,
        template_id: tpl,
        user_id: pub,
        ...(priv ? { accessToken: priv } : {}),
        template_params: {
          to_email: toEmail,
          subject,
          headline,
          body,
          cta_url: ctaUrl || `${APP_URL}/app`,
        },
      }),
    })
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '')
      return { ok: false, reason: 'emailjs_error', status: resp.status, message: txt }
    }
    return { ok: true }
  } catch (e) {
    return { ok: false, reason: 'exception', message: e?.message || String(e) }
  }
}

export default async function handler(req, res) {
  const cronSecret = process.env.CRON_SECRET
  if (cronSecret) {
    const authHeader = req.headers.authorization || ''
    if (authHeader !== `Bearer ${cronSecret}`) {
      return res.status(401).json({ ok: false, message: 'Unauthorized' })
    }
  } else {
    console.warn('[cron-welcome] CRON_SECRET no configurado — endpoint sin proteger')
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.VITE_SUPABASE_URL) {
    return res.status(500).json({ ok: false, message: 'Server misconfigured (supabase)' })
  }

  const supa = createClient(
    process.env.VITE_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  )

  const r = await enviarBienvenidasPendientes(supa, sendSystemEmail)

  console.log('[cron-welcome]', JSON.stringify(r))
  return res.status(200).json({ ok: true, ranAt: new Date().toISOString(), ...r })
}
