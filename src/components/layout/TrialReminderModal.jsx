import { useState, useEffect } from 'react'
import { useAuth } from '../../context/AuthContext'

/**
 * TrialReminderModal — reemplaza emails día 5 / día 7 / expired.
 *
 * Filosofía: in-app > email para conversion en SaaS pyme.
 * - Cuando el user abre la app en un día clave, le aparece UNA VEZ el modal.
 * - No spamea: persistencia por (user_id × milestone).
 * - Más alto open-rate que email: 100% del tráfico activo ve esto.
 *
 * Milestones disparadores:
 *   day_5  → "Te quedan 2 días" (warm-up)
 *   day_7  → "Hoy se vence" (cierre)
 *   day_8  → "Tu workspace se pausó" (recovery)
 *
 * Persistencia: localStorage 'anma_trial_milestone_<n>' = ISO date dismissed.
 */

const MILESTONES = {
  day_5: {
    daysLeft: 2,
    icon: 'fa-hourglass-half',
    color: '#D97706',
    bg: 'linear-gradient(135deg, #FEF3C7, #FDE68A)',
    title: 'Te quedan 2 días de prueba',
    body: '¿Cómo va? Si querés que tus datos sigan después del día 7, activá tu plan ahora — sin compromisos de permanencia.',
    cta: 'Activar plan ahora',
    secondary: 'Seguir probando',
  },
  day_7: {
    daysLeft: 0,
    icon: 'fa-fire',
    color: '#DC2626',
    bg: 'linear-gradient(135deg, #FEE2E2, #FECACA)',
    title: 'Último día de prueba',
    body: 'Hoy termina tu trial. Si activás ahora, mantenés todo: presupuestos, clientes, productos. Si no, mañana pausamos el workspace (datos guardados 90 días).',
    cta: 'Activar para no perder nada',
    secondary: 'Decidir más tarde',
  },
  expired: {
    daysLeft: -1,
    icon: 'fa-pause',
    color: '#6B7280',
    bg: 'linear-gradient(135deg, #F6F1E9, #ECE3D6)',
    title: 'Tu workspace está pausado',
    body: 'Tus datos están guardados y seguros. Activá tu plan para retomar exactamente donde quedaste — sin perder nada.',
    cta: 'Reactivar workspace',
    secondary: 'Salir',
  },
}

const STORAGE_PREFIX = 'anma_trial_milestone_'

function getCurrentMilestone(trial) {
  if (!trial?.isTrial) return null
  const { daysLeft } = trial
  if (daysLeft === 2) return 'day_5'
  // Ojo: getTrialStatus corta daysLeft en 0 y `active` es daysLeft > 0, asi
  // que la condicion vieja (=== 0 && active) no podia darse nunca y el aviso
  // del ultimo dia no salia. Cuando llega a 0 la app ya muestra la pantalla
  // de vencido, asi que el ultimo dia util es 1.
  if (daysLeft === 1) return 'day_7'
  return null
}

function wasShownToday(key, userId) {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + (userId || 'anon') + '_' + key)
    if (!raw) return false
    return raw.slice(0, 10) === new Date().toISOString().slice(0, 10)
  } catch {
    return false
  }
}

function markShownToday(key, userId) {
  try { localStorage.setItem(STORAGE_PREFIX + (userId || 'anon') + '_' + key, new Date().toISOString()) } catch { /* ignorar */ }
}

// Email al usuario: UNA sola vez por etapa (no por día) para no spamear.
const EMAIL_PREFIX = 'anma_trial_email_'
function trialEmailAlreadySent(key, userId) {
  try { return !!localStorage.getItem(EMAIL_PREFIX + (userId || 'anon') + '_' + key) } catch { return false }
}
function markTrialEmailSent(key, userId) {
  try { localStorage.setItem(EMAIL_PREFIX + (userId || 'anon') + '_' + key, new Date().toISOString()) } catch { /* ignorar */ }
}

export default function TrialReminderModal() {
  const { trial, user, loading } = useAuth()
  const [milestone, setMilestone] = useState(null)
  const [exiting, setExiting] = useState(false)

  useEffect(() => {
    if (loading || !user || !trial) return
    const m = getCurrentMilestone(trial)
    if (!m) return

    // Email al usuario — una sola vez por etapa (independiente del modal).
    if (!trialEmailAlreadySent(m, user.id)) {
      markTrialEmailSent(m, user.id)
      import('../../lib/systemEmail')
        .then(({ notifyUserTrial }) => notifyUserTrial({
          email: user.email,
          businessName: user.user_metadata?.business_name,
          phase: m,
          daysLeft: trial.daysLeft,
        }))
        .catch(() => {})
    }

    // Delay para no aparecer encima del WelcomeTour si es el primer login
    const delay = setTimeout(() => {
      if (!wasShownToday(m, user.id)) {
        setMilestone(m)
        markShownToday(m, user.id)
      }
    }, 2400)
    return () => clearTimeout(delay)
  }, [trial?.daysLeft, trial?.isTrial, user, loading])

  if (!milestone) return null

  const m = MILESTONES[milestone]

  const close = () => {
    setExiting(true)
    setTimeout(() => { setMilestone(null); setExiting(false) }, 280)
  }

  const goActivate = () => {
    // Llevamos al user a la página de activación (que dispara MP)
    window.location.href = '/app/activar'
    close()
  }

  return (
    <>
      <div onClick={close} style={{
        position: 'fixed', inset: 0, zIndex: 9998,
        background: 'rgba(15,12,60,.55)',
        backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)',
        opacity: exiting ? 0 : 1, transition: 'opacity .25s',
      }} />
      <div style={{
        position: 'fixed', zIndex: 9999,
        left: '50%', top: '50%',
        transform: `translate(-50%, -50%) ${exiting ? 'scale(.95)' : 'scale(1)'}`,
        opacity: exiting ? 0 : 1,
        width: 'calc(100vw - 28px)', maxWidth: 440,
        background: 'var(--surface, #fff)', borderRadius: 18,
        boxShadow: '0 20px 60px rgba(15,12,60,.3), 0 4px 12px rgba(0,0,0,.08)',
        overflow: 'hidden',
        transition: 'opacity .25s, transform .28s cubic-bezier(.34,1.56,.64,1)',
      }}>
        {/* Header */}
        <div style={{
          padding: '28px 26px 22px',
          background: m.bg,
          textAlign: 'center', position: 'relative',
        }}>
          <button onClick={close} aria-label="Cerrar" style={{
            position: 'absolute', top: 12, right: 12,
            width: 30, height: 30, borderRadius: 8,
            background: 'rgba(255,255,255,.6)', border: 'none',
            color: 'var(--txt2)', cursor: 'pointer', fontSize: 14,
          }}>
            <i className="fa fa-xmark" />
          </button>
          <div style={{
            width: 60, height: 60, borderRadius: 18,
            background: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 14px', color: m.color, fontSize: 26,
            boxShadow: '0 8px 24px rgba(0,0,0,.12)',
          }}>
            <i className={`fa ${m.icon}`} />
          </div>
          <h2 style={{ fontSize: 19, fontWeight: 800, color: '#1f1f1f', margin: '0 0 4px', letterSpacing: '-.3px', lineHeight: 1.2 }}>
            {m.title}
          </h2>
        </div>

        {/* Body */}
        <div style={{ padding: '20px 26px 22px' }}>
          <p style={{ fontSize: 14, color: 'var(--txt2)', margin: '0 0 22px', lineHeight: 1.6, textAlign: 'center' }}>
            {m.body}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              onClick={goActivate}
              style={{
                width: '100%', padding: '13px 18px', borderRadius: 11, border: 'none',
                background: `linear-gradient(135deg, ${m.color}, ${m.color}dd)`,
                color: '#fff', fontSize: 14, fontWeight: 700,
                cursor: 'pointer', fontFamily: 'inherit',
                boxShadow: `0 6px 20px ${m.color}40`,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              }}
            >
              <i className="fa fa-bolt" />
              {m.cta}
            </button>
            <button
              onClick={close}
              style={{
                width: '100%', padding: '12px 18px', borderRadius: 11,
                background: 'transparent', border: '1.5px solid var(--border, #ECE3D6)',
                color: 'var(--txt3, #6B7280)', fontSize: 13, fontWeight: 600,
                cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              {m.secondary}
            </button>
          </div>

          <div style={{ marginTop: 14, fontSize: 11, color: 'var(--txt4, #9ca3af)', textAlign: 'center', lineHeight: 1.5 }}>
            <i className="fa fa-shield-halved" style={{ marginRight: 5, color: m.color }} />
            Sin contratos · Cancelás cuando quieras · Datos guardados 90 días
          </div>
        </div>
      </div>
    </>
  )
}
