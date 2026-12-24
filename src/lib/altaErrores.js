/**
 * ANMA Hub — Leer lo que devuelve el alta.
 *
 * Esta en su propio archivo, sin dependencias, por una razon: decide si
 * alguien queda afuera y si hay que avisar. Una regla asi se prueba, y para
 * probarla no puede arrastrar React ni las env vars de Vite.
 */

/**
 * ¿El que fallo fue el sistema? Es decir: la persona no puede arreglarlo
 * escribiendo distinto, y del otro lado hay que enterarse.
 *
 * El caso que motivo esto: un trigger roto sobre el alta hace que Supabase
 * conteste "Database error saving new user". Eso no le dice nada a nadie y
 * antes salia tal cual en pantalla.
 */
export function esFallaDeSistema(raw) {
  const m = String(raw || '').toLowerCase()
  return m.includes('database error')
      || m.includes('unexpected_failure')
      || m.includes('has no field')
      || m.includes('internal server error')
}

/** Lo que ve la persona. Sin jerga y sin dejarla sin salida. */
export const TEXTO_FALLA_DE_SISTEMA =
  'No se pudo crear la cuenta por un problema nuestro, no por algo que hayas hecho. '
  + 'Ya quedó avisado y te escribimos para dejarte adentro. '
  + 'Si lo necesitás ahora, escribinos a holaanmahub@gmail.com.'
