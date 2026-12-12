/* ─────────────────────────────────────────
   ANMA Hub — Mail de bienvenida diferido
   ─────────────────────────────────────────
   Sale UNA HORA después del registro, no en el momento. La hora de espera es
   a propósito: un mail que llega en el mismo segundo en que apretaste "crear
   cuenta" se lee como automático, y este tiene que leerse como escrito por
   una persona.

   Por qué vive acá y no en el navegador: el envío desde el cliente sale sí o
   sí en el acto, y si la persona cierra la pestaña no sale nunca. Desde el
   servidor sale igual, aunque ya se haya ido.

   Idempotente: marca workspaces.welcome_sent_at y nunca manda dos veces. Por
   eso lo pueden llamar los dos crons sin pisarse.

   Requiere la columna welcome_sent_at — está en SUPABASE_CONTACTO_SIGNUP.sql.
──────────────────────────────────────── */

const APP_URL = 'https://anmahub.com'
const BOOKING_URL_DEFAULT = 'https://calendar.app.google/zY4dxQUS4S99WZga6'
const ESPERA_MS = 60 * 60 * 1000          // la hora de gracia
const VENTANA_MS = 7 * 24 * 60 * 60 * 1000 // no rescatar registros viejos
const TANDA = 40                           // tope por corrida

/* El texto. Se edita acá y en ningún otro lado. */
export function armarBienvenida({ businessName, bookingUrl }) {
  const nombre = (businessName || '').trim()
  const saludo = nombre ? `Hola ${nombre},` : 'Hola,'

  const url = bookingUrl || BOOKING_URL_DEFAULT
  const demo = url
    ? `Y si preferís que lo veamos juntos, podemos hacer una demo guiada breve de 30 minutos para conocernos, ver cómo trabajás hoy y orientarte según tu negocio. Si te sirve esa opción, elegí día y horario acá:\n${url}\nO respondé este correo con tu teléfono si te resulta más cómodo coordinar por WhatsApp.`
    : 'Y si preferís que lo veamos juntos, podemos hacer una demo guiada breve de 30 minutos para conocernos, ver cómo trabajás hoy y orientarte según tu negocio. Respondé este correo con tu disponibilidad, o con tu teléfono si te resulta más cómodo coordinar por WhatsApp.'

  return {
    subject: 'Te doy una mano para arrancar con ANMA Hub',
    headline: 'Bienvenida a ANMA Hub',
    body: [
      `${saludo} soy Ana, creadora de ANMA Hub.`,
      '',
      'Vi que creaste tu cuenta y quería saludarte.',
      '',
      `Para que puedas empezar a tu ritmo sin perder tiempo buscando por dónde arrancar, te dejo acá la guía inicial paso a paso con lo esencial para configurar tu cuenta y entender cómo funciona el sistema en pocos minutos:\n${APP_URL}/recursos/primeros-pasos`,
      '',
      'Una cosa que conviene saber desde el primer día: cuando creaste la cuenta elegiste con qué arrancar, y está bien así. Stock, compras y entregas quedan ahí y las prendés desde Configuración el día que te hagan falta, sin pagar nada más.',
      '',
      demo,
      '',
      'Quedo atenta a cualquier consulta. Un saludo,',
      '',
      'Ana Peralta',
    ].join('\n'),
    ctaUrl: `${APP_URL}/app`,
  }
}

/**
 * Busca los registros que ya cumplieron la hora y todavía no recibieron nada.
 *
 * @param {object} supa        cliente de Supabase con service_role
 * @param {function} enviar    sendSystemEmail del cron que lo llama
 * @returns {Promise<{enviados: string[], errores: object[], pendientes: number}>}
 */
export async function enviarBienvenidasPendientes(supa, enviar) {
  const salida = { enviados: [], errores: [], pendientes: 0 }
  const ahora = Date.now()
  const listoDesde = new Date(ahora - ESPERA_MS).toISOString()
  const noAntesDe = new Date(ahora - VENTANA_MS).toISOString()

  const { data: filas, error } = await supa
    .from('workspaces')
    .select('id, name, contact_email, created_at')
    .is('welcome_sent_at', null)
    .lt('created_at', listoDesde)
    .gt('created_at', noAntesDe)
    .order('created_at', { ascending: true })
    .limit(TANDA)

  if (error) {
    salida.errores.push({ paso: 'select', message: error.message })
    return salida
  }

  salida.pendientes = (filas || []).length

  for (const ws of (filas || [])) {
    // El name del workspace suele ser el mail del registro: no sirve de saludo.
    const esMail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(ws.name || '').trim())
    const destino = ws.contact_email || (esMail ? ws.name : '')

    if (!destino) {
      // Sin mail no hay nada que mandar. Se marca igual para no reintentar
      // en cada corrida: queda en el panel para contactar a mano.
      await supa.from('workspaces')
        .update({ welcome_sent_at: new Date().toISOString() })
        .eq('id', ws.id)
      salida.errores.push({ id: ws.id, reason: 'sin_email' })
      continue
    }

    const { subject, headline, body, ctaUrl } = armarBienvenida({
      businessName: esMail ? '' : ws.name,
      bookingUrl: process.env.VITE_BOOKING_URL || BOOKING_URL_DEFAULT,
    })

    const r = await enviar({ toEmail: destino, subject, headline, body, ctaUrl })

    if (r?.ok) {
      const { error: errUpd } = await supa.from('workspaces')
        .update({ welcome_sent_at: new Date().toISOString() })
        .eq('id', ws.id)
      if (errUpd) salida.errores.push({ id: ws.id, reason: 'no_marco', message: errUpd.message })
      else salida.enviados.push(destino)
    } else {
      // No se marca: se reintenta en la próxima corrida.
      salida.errores.push({ id: ws.id, reason: r?.reason || 'envio_fallido', message: r?.message })
    }
  }

  return salida
}
