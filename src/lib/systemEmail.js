/* ─────────────────────────────────────────
   ANMA Hub — Emails del SISTEMA (vía EmailJS)
   ─────────────────────────────────────────
   Distinto del EmailJS del usuario (que manda presupuestos a SUS clientes,
   con credenciales por-workspace en Config). Acá usamos UNA cuenta EmailJS
   del sistema (de Ana) para:
     1. Avisar a Ana cuando alguien se registra (notifyAdminSignup)
     2. Avisar al usuario cuando su prueba está por vencer / venció (notifyUserTrial)
     3. Darle la bienvenida al usuario al registrarse (notifyUserWelcome)

   Las DOS funciones usan EL MISMO TEMPLATE (plan free de EmailJS = 1 template).
   El template debe usar variables genéricas: {{to_email}} {{subject}}
   {{headline}} {{body}} {{cta_url}}.

   Credenciales por env vars (Vercel → Settings → Environment Variables):
     VITE_EMAILJS_SYS_SERVICE      → Service ID de EmailJS
     VITE_EMAILJS_SYS_PUBLIC_KEY   → Public Key
     VITE_EMAILJS_SYS_TPL          → Template ID (uno solo, sirve para ambos)
     VITE_ADMIN_EMAIL              → (opcional) email de Ana, default abajo

   Si faltan las env vars, las funciones hacen no-op silencioso.
─────────────────────────────────────────── */

const SVC = import.meta.env.VITE_EMAILJS_SYS_SERVICE || ''
const PUB = import.meta.env.VITE_EMAILJS_SYS_PUBLIC_KEY || ''
const TPL = import.meta.env.VITE_EMAILJS_SYS_TPL
        || import.meta.env.VITE_EMAILJS_SYS_TPL_SIGNUP
        || import.meta.env.VITE_EMAILJS_SYS_TPL_TRIAL
        || ''
const ADMIN_EMAIL = import.meta.env.VITE_ADMIN_EMAIL || 'ana.mbperalta@gmail.com'

/* Pagina de reservas de Google Calendar de Ana. Va por defecto para que
   funcione sin configurar nada; VITE_BOOKING_URL la pisa si algun dia
   cambia y no se quiere tocar el codigo. */
export const BOOKING_URL = import.meta.env.VITE_BOOKING_URL || 'https://calendar.app.google/zY4dxQUS4S99WZga6'

async function emailjsSend(params) {
  if (!SVC || !PUB || !TPL) return false
  try {
    const emailjs = (await import('@emailjs/browser')).default
    await emailjs.send(SVC, TPL, params, PUB)
    return true
  } catch (e) {
    if (import.meta.env.DEV) console.warn('systemEmail send failed:', e?.text || e?.message || e)
    return false
  }
}

export async function notifyAdminSignup({ businessName, email, source = 'email' }) {
  const src = source === 'google' ? 'Google' : 'Email'
  const fecha = new Date().toLocaleString('es-AR', { dateStyle: 'long', timeStyle: 'short' })
  return emailjsSend({
    to_email:  ADMIN_EMAIL,
    subject:   `Nuevo registro en ANMA Hub: ${businessName || email || 'sin nombre'}`,
    headline:  'Nuevo registro en ANMA Hub',
    body:      `Negocio: ${businessName || '—'}\nEmail: ${email || '—'}\nRegistrado vía: ${src}\nFecha: ${fecha}\n\nEntrá al Admin para contactarlo.`,
    cta_url:   'https://anmahub.com/app/admin',
  })
}

/**
 * El alta se rompio por algo del sistema (no porque el mail ya exista ni
 * porque la contrasena sea corta). Hasta ahora esto fallaba callado: la
 * persona veia un mensaje crudo de Postgres y del otro lado no se enteraba
 * nadie. Un invitado al programa que no puede entrar es el peor momento
 * posible para no enterarse.
 *
 * Se avisa una sola vez por mail y motivo (la cuota de EmailJS son 200 al
 * mes, compartida con todo lo demas): si la persona reintenta cinco veces,
 * sale un aviso, no cinco.
 */
export async function notifyAdminSignupFailed({ email, businessName, motivo }) {
  const clave = `anma_alta_fallo:${email || ''}:${String(motivo || '').slice(0, 40)}`
  try {
    if (sessionStorage.getItem(clave)) return false
    sessionStorage.setItem(clave, '1')
  } catch { /* sin sessionStorage, se avisa igual */ }

  const fecha = new Date().toLocaleString('es-AR', { dateStyle: 'long', timeStyle: 'short' })
  return emailjsSend({
    to_email: ADMIN_EMAIL,
    subject:  `Falló un alta en ANMA Hub: ${businessName || email || 'sin nombre'}`,
    headline: 'Alguien no pudo crear su cuenta',
    body:     `Negocio: ${businessName || '—'}\nEmail: ${email || '—'}\nFecha: ${fecha}\n\n`
            + `Lo que devolvió el servidor:\n${motivo || '—'}\n\n`
            + `Si dice "Database error saving new user", el que falla es un trigger `
            + `sobre el alta. En el SQL Editor:\n`
            + `SELECT prosrc LIKE '%NEW.owner_id%' AS esta_la_version_rota\n`
            + `  FROM pg_proc WHERE proname = 'copy_acquisition_from_user_metadata';\n\n`
            + `Escribile vos: esa persona no puede entrar sola.`,
    cta_url:  'https://anmahub.com/app/admin',
  })
}

/* Bienvenida al usuario, apenas se registra.
   Hasta ahora el unico mail del alta iba a Ana: el usuario no recibia nada
   (o solo la confirmacion de Supabase, si "Confirm email" esta activado).

   Orden del mensaje, que es lo que lo hace funcionar:
     1. Saludar como persona, no como sistema.
     2. Sacar la duda de la plata antes de que la piensen: no hay tarjeta
        cargada, asi que no hay nada que se pueda cobrar.
     3. Reconocer que probar algo nuevo queda siempre para despues, y
        ofrecer la via corta en vez de pedir una reunion.
     4. Dar permiso a no hacer nada. Es lo que baja la guardia. */
export async function notifyUserWelcome({ email, businessName }) {
  if (!email) return false
  const nombre = (businessName || '').trim()
  const saludo = nombre ? `Hola ${nombre}, soy Ana.` : 'Hola, soy Ana.'
  const agenda = BOOKING_URL
    ? `Elegí el día y la hora que mejor te venga acá:\n${BOOKING_URL}`
    : 'Si te sirve, respondeme este mail y lo coordinamos.'
  return emailjsSend({
    to_email: email,
    subject:  'Tu cuenta ya está lista (y te doy una mano para arrancar)',
    headline: 'Bienvenida a ANMA Hub',
    body: [
      `${saludo} Hice ANMA Hub, y te escribo para darte la bienvenida.`,
      '',
      'Antes que nada, lo que suele dar vueltas y casi nadie pregunta: no cargaste ninguna tarjeta, así que no se te puede cobrar nada. Tenés 7 días con todo habilitado, y si al final no activás el plan, la cuenta queda en pausa. Nada más. Sin débito automático ni letra chica.',
      '',
      'Lo segundo: sé que probar un sistema nuevo en medio del día a día es una cosa más para hacer, y que el tiempo nunca sobra. Así que si querés, lo arrancamos en una llamada de 30 minutos: dejamos tu negocio cargado con tus productos, tus clientes y tus precios, y terminás con el sistema andando en vez de con una lista de cosas por configurar.',
      '',
      agenda,
      '',
      'Y si preferís recorrerlo a tu ritmo, también está perfecto. Estoy de este lado por cualquier cosa que necesites.',
      '',
      'Ana',
    ].join('\n'),
    cta_url: 'https://anmahub.com/app',
  })
}

export async function notifyUserTrial({ email, businessName, phase, daysLeft }) {
  if (!email) return false
  const copy = {
    day_5: {
      subject: 'Te quedan 2 días de prueba en ANMA',
      headline: 'Tu prueba está por terminar',
      body: 'Faltan 2 días para que termine tu período de prueba. Activá tu plan para que tus presupuestos, clientes y productos sigan disponibles sin interrupciones.',
    },
    day_7: {
      subject: 'Hoy se vence tu prueba de ANMA',
      headline: 'Último día de prueba',
      body: 'Hoy es el último día de tu prueba. Activá tu plan ahora para no perder el acceso a tu negocio en ANMA.',
    },
    expired: {
      subject: 'Tu prueba de ANMA terminó — reactivá cuando quieras',
      headline: 'Tu período de prueba terminó',
      body: 'Tu prueba llegó a su fin, pero tus datos siguen guardados y seguros. Reactivá tu plan para retomar exactamente donde quedaste.',
    },
  }[phase] || {
    subject: 'Tu prueba de ANMA terminó — reactivá cuando quieras',
    headline: 'Tu período de prueba terminó',
    body: 'Tu prueba llegó a su fin, pero tus datos siguen guardados y seguros. Reactivá tu plan para retomar exactamente donde quedaste.',
  }

  return emailjsSend({
    to_email:  email,
    subject:   copy.subject,
    headline:  copy.headline,
    body:      copy.body,
    cta_url:   'https://anmahub.com/app/activar',
  })
}
