/* ─────────────────────────────────────────
   ANMA Hub — Trial engine
   7 días desde trial_started_at en user_metadata.
   Si el usuario tiene `subscribed: true` o `invited_to_site`
   (operador invitado), el trial no aplica.
───────────────────────────────────────── */
export const TRIAL_DAYS = 7

/** Los invitados al programa "Los primeros" prueban 30 dias en vez de 7. */
export const TRIAL_DAYS_PROGRAMA = 30

/**
 * Cuantos dias dura el trial de ESTE usuario.
 * Lee `trial_days` del user_metadata y cae a 7 si no esta o es basura, asi
 * que las cuentas viejas siguen exactamente igual.
 */
export function trialDaysOf(meta) {
  const n = Number(meta?.trial_days)
  return Number.isFinite(n) && n > 0 ? n : TRIAL_DAYS
}

/** Los dias que le tocan a alguien que entra por este canal de adquisicion. */
export function trialDaysForChannel(channel) {
  return channel === 'programa' ? TRIAL_DAYS_PROGRAMA : TRIAL_DAYS
}

/**
 * @param {object|null} user  — Supabase user object
 * @returns {{ isTrial, active, expired, daysLeft, elapsedDays }}
 */
export function getTrialStatus(user) {
  const NONE = { isTrial: false, active: false, expired: false, daysLeft: 0, elapsedDays: 0 }
  if (!user) return NONE

  const meta = user.user_metadata || {}

  // Usuarios suscritos o invitados → sin restricciones de trial
  if (meta.subscribed)       return NONE
  if (meta.invited_to_site)  return NONE

  // Sin trial_started_at → usuario legacy (anterior al sistema de trial)
  if (!meta.trial_started_at) return NONE

  const started     = new Date(meta.trial_started_at).getTime()
  const elapsed     = Date.now() - started
  const elapsedDays = Math.floor(elapsed / 86_400_000)
  const daysLeft    = Math.max(0, trialDaysOf(meta) - elapsedDays)

  return {
    isTrial:     true,
    active:      daysLeft > 0,
    expired:     daysLeft === 0,
    daysLeft,
    elapsedDays,
    // Cuantos dias dura esta prueba en total. Lo necesita cualquier cosa que
    // dibuje "cuanto llevo": sin esto se divide por 7 a mano y la barra de
    // alguien del programa queda llena 23 dias seguidos.
    totalDays:   trialDaysOf(meta),
  }
}
