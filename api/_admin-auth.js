/**
 * ANMA Hub — Puerta de los endpoints de admin.
 *
 * Estaba repetida en cada endpoint: la lista de mails, el parseo del Bearer y
 * la verificacion contra Supabase, copiadas tal cual. Tres copias de la misma
 * lista es el modo de fallar que este proyecto ya conoce: alguien agrega un
 * admin en una y las otras dos lo rechazan sin decir por que.
 *
 * Ojo con una diferencia que habia entre el cliente y el server: AuthContext
 * compara en minuscula y los endpoints comparaban tal cual venia. Con un mail
 * en otra capitalizacion, la persona veia el panel y la API le contestaba 403.
 * Aca se compara siempre en minuscula.
 */

import { createClient } from '@supabase/supabase-js'
import { supabaseUrl, supabaseAnonKey, missingSupabaseEnv } from './_env.js'

export const ADMIN_EMAILS = ['ana.mbperalta@gmail.com']

export const isAdminEmail = (email) =>
  !!email && ADMIN_EMAILS.includes(String(email).toLowerCase().trim())

/**
 * Valida el `Authorization: Bearer <jwt>` y que sea de un admin global.
 *
 * Devuelve el `user` si pasa. Si no pasa devuelve null y YA respondio con el
 * status y el motivo, asi que el handler solo tiene que cortar:
 *
 *   const user = await requireAdmin(req, res)
 *   if (!user) return
 */
export async function requireAdmin(req, res) {
  const authHeader = req.headers.authorization || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null
  if (!token) {
    res.status(401).json({ ok: false, message: 'Falta el token de sesión.' })
    return null
  }

  const missing = missingSupabaseEnv()
  if (missing) {
    res.status(500).json({ ok: false, message: `Vercel: faltan env vars — ${missing}` })
    return null
  }

  try {
    const supaUser = createClient(supabaseUrl(), supabaseAnonKey() || '', {
      global: { headers: { Authorization: `Bearer ${token}` } },
    })
    const { data: { user }, error } = await supaUser.auth.getUser(token)
    if (error || !user) {
      res.status(401).json({ ok: false, message: 'Sesión inválida o vencida.' })
      return null
    }
    if (!isAdminEmail(user.email)) {
      res.status(403).json({ ok: false, message: 'Esta pantalla es solo del admin.' })
      return null
    }
    return user
  } catch (e) {
    res.status(500).json({ ok: false, message: e?.message || 'No se pudo validar la sesión.' })
    return null
  }
}
