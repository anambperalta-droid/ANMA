import { useState, useEffect, useMemo, useRef } from 'react'
import { useData } from '../../context/DataContext'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { fmt, db, dbW, dbDel } from '../../lib/storage'
import { getDefaultTemplates, templatesAreOutdated } from '../../lib/voice'
import { moduloActivo } from '../../lib/modulos'

/* Version de los defaults — subir cada vez que cambie el set en voice.js */
const DEFAULTS_VERSION = 3
const VERSION_KEY = 'waTemplatesVersion'

/* La version de las plantillas se guardaba con clave cruda de localStorage, o
   sea COMPARTIDA entre los usuarios del mismo dispositivo — justo lo que la
   regla de storage del proyecto manda evitar. El efecto: si A abría la app y
   migraba a la version nueva, el marcador quedaba en la version nueva para
   todos, así que B se saltaba su propia migracion y se quedaba con las
   plantillas viejas para siempre, sin error ni aviso.
   Ahora se guarda por usuario con db/dbW. La clave cruda se lee una sola vez
   como respaldo, para que a quien ya estaba al dia no le salte una migracion
   de la nada; en cuanto hay una version nueva se escribe la propia. */
function leerVersionPlantillas() {
  const propia = db(VERSION_KEY, null)
  if (propia !== null && propia !== undefined) return Number(propia) || 0
  try { return Number(localStorage.getItem(VERSION_KEY) || 0) } catch { return 0 }
}

/* ── Formato fecha ANMA: d-m-aa (ej: 2-10-26) ── */
function formatFechaAR(iso) {
  if (!iso) return ''
  if (iso instanceof Date) return `${iso.getDate()}-${iso.getMonth() + 1}-${String(iso.getFullYear()).slice(2)}`
  const m = String(iso).trim().match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${Number(m[3])}-${Number(m[2])}-${m[1].slice(2)}` : String(iso)
}

/* ═══ 5 Solapas de venta ═══ */
const STAGES = ['Captación', 'Presupuestos', 'Pagos', 'Logística', 'Post-Venta']

/* La biblioteca entera es de la central: de 62 plantillas, 54 son de captar,
   presupuestar, cobrar y post-venta. Solo la etapa Logística depende de la
   mini app: si el comercio no despacha, esas 8 sobran y la solapa se esconde.
   Las plantillas no se borran — vuelven si prende la mini app de nuevo. */
const STAGE_MODULO = { 'Logística': 'entregas' }
const STAGE_ICONS = {
  'Captación': 'fa-bullhorn',
  'Presupuestos': 'fa-file-invoice-dollar',
  'Pagos': 'fa-credit-card',
  'Logística': 'fa-truck-fast',
  'Post-Venta': 'fa-heart',
}

/* ═══ Templates default — ahora adaptados según tipoVenta del usuario ═══
   Ver /lib/voice.js: getDefaultTemplates(tipoVenta) devuelve el set B2C
   o B2B según el modelo comercial. Lo invocamos en runtime dentro del
   componente para tener acceso al config. */

/* ── Paleta soft ── */
const P = {
  card: 'var(--surface)',
  cardBorder: 'var(--border)',
  bubble: '#F2F8EB',
  bubbleBorder: '#dcfce7',
  text: 'var(--txt)',
  textSoft: 'var(--txt3)',
  textMuted: 'var(--txt4)',
  accent: '#25D366',
  accentSoft: 'rgba(37,211,102,.08)',
  accentBorder: 'rgba(37,211,102,.2)',
  shadow: 'var(--sh)',
  shadowHover: 'var(--sh-md)',
  varTag: '#0d9488',
  varBg: 'rgba(13,148,136,.08)',
}

/* ── Highlight {{var}} con estilo suave ── */
function HighlightedText({ text }) {
  const parts = text.split(/({{[^}]+}})/g)
  return (
    <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.85, letterSpacing: '-.01em' }}>
      {parts.map((part, i) =>
        /^{{.+}}$/.test(part) ? (
          <span key={i} style={{ background: P.varBg, color: P.varTag, fontWeight: 600, borderRadius: 4, padding: '1px 5px', fontSize: '0.92em', fontFamily: "'SF Mono','Fira Code',monospace" }}>{part}</span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </div>
  )
}

/* ── Selector de cliente premium / minimalista ── */
function ClientSelector({ clients, selected, onSelect, onClear }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const ref = useRef()

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const lq = q.toLowerCase()
  const filtered = q
    ? clients.filter(c => (c.contact || '').toLowerCase().includes(lq) || (c.company || '').toLowerCase().includes(lq)).slice(0, 8)
    : clients.slice(0, 8)

  const pick = (c) => { onSelect(c); setQ(''); setOpen(false) }

  if (selected) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10, background: 'var(--surface)',
        border: `1px solid ${P.accentBorder}`, borderRadius: 12, padding: '8px 14px',
        boxShadow: '0 1px 3px rgba(37,211,102,.06)',
      }}>
        <div style={{
          width: 32, height: 32, borderRadius: 10, background: 'linear-gradient(135deg, #25D366 0%, #128C7E 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, color: '#fff', flexShrink: 0,
        }}>
          {(selected.company || selected.contact || '?')[0].toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: P.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {selected.contact || '—'} <span style={{ color: P.textMuted, fontWeight: 400 }}>{selected.company ? `— ${selected.company}` : ''}</span>
          </div>
          {selected.wa && <div style={{ fontSize: 11, color: P.textSoft, marginTop: 1 }}><i className="fa-brands fa-whatsapp" style={{ marginRight: 4, color: P.accent }} />{selected.wa}</div>}
        </div>
        <button onClick={onClear} style={{
          background: 'none', border: '1px solid var(--border)', borderRadius: 8, color: P.textMuted,
          cursor: 'pointer', fontSize: 11, padding: '4px 8px', transition: 'all .15s',
        }}
          onMouseEnter={e => { e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.borderColor = '#fca5a5' }}
          onMouseLeave={e => { e.currentTarget.style.color = P.textMuted; e.currentTarget.style.borderColor = 'var(--border)' }}>
          <i className="fa fa-xmark" />
        </button>
      </div>
    )
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10, background: 'var(--surface)',
        border: '1px solid var(--border)', borderRadius: 12, padding: '9px 14px',
        transition: 'border-color .15s, box-shadow .15s',
        boxShadow: open ? '0 0 0 3px rgba(37,211,102,.08)' : 'none',
        borderColor: open ? P.accentBorder : 'var(--border)',
      }}>
        <i className="fa fa-magnifying-glass" style={{ color: P.textMuted, fontSize: 13 }} />
        <input type="text" value={q}
          className="msg-cli-search"
          onChange={e => { setQ(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          placeholder="Buscar cliente por nombre o empresa..."
          style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', fontSize: 13, color: P.text, fontFamily: 'inherit', fontWeight: 500 }}
          autoComplete="off" />
      </div>
      {open && filtered.length > 0 && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 200,
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12,
          boxShadow: 'var(--sh-md)', maxHeight: 240, overflowY: 'auto', marginTop: 4,
        }}>
          {filtered.map(c => (
            <div key={c.id} onClick={() => pick(c)} style={{
              padding: '10px 14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10,
              borderBottom: '1px solid var(--border)', transition: 'background .12s',
            }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
              <div style={{
                width: 28, height: 28, borderRadius: 8,
                background: 'linear-gradient(135deg, #25D366 0%, #128C7E 100%)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 10, fontWeight: 800, color: '#fff', flexShrink: 0,
              }}>
                {(c.company || c.contact || '?')[0].toUpperCase()}
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: P.text }}>{c.contact || '—'}</div>
                <div style={{ fontSize: 10, color: P.textMuted }}>{c.company}{c.wa ? ` · ${c.wa}` : ''}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Panel de variables sticky ── */
function VariablesPanel({ client, config, budget }) {
  const c = config
  // Base con IVA: lo que el cliente realmente paga (totalFinal/depositFinal en
  // presupuestos con IVA). Usar total/depositAmt mandaba montos sin IVA al cliente.
  const senia = budget ? (Number(budget.depositFinal || budget.depositAmt) || 0) : 0
  const total = budget ? (Number(budget.totalFinal || budget.total) || 0) : 0
  /* El saldo se calcula contra lo realmente cobrado: si el cliente ya pago
     cuotas despues de la senia, restarle solo la senia le reclamaba de mas. */
  const pagosB = Array.isArray(budget?.payments) ? budget.payments : []
  const cobradoB = pagosB.length > 0 ? pagosB.reduce((s2, p) => s2 + (Number(p.amount) || 0), 0) : senia
  const saldo = Math.max(0, total - cobradoB)
  const deliveryISO = budget?.deliveryDate
  const dd = deliveryISO ? Math.ceil((new Date(deliveryISO + 'T00:00') - new Date()) / 86400000) : null
  const diasVencido = dd !== null && dd < 0 ? Math.abs(dd) : null
  const linkPago = c.linkPago || c.mpLink || null
  const vars = [
    { key: 'nombre', icon: 'fa-user', value: client?.contact },
    { key: 'empresa', icon: 'fa-building', value: client?.company },
    { key: 'negocio', icon: 'fa-store', value: c.businessName || 'ANMA' },
    { key: 'precio', icon: 'fa-coins', value: budget ? fmt(total) : null },
    { key: 'saldo', icon: 'fa-scale-balanced', value: budget && saldo > 0 ? fmt(saldo) : null },
    { key: 'seña', icon: 'fa-hand-holding-dollar', value: budget && senia > 0 ? fmt(senia) : null },
    { key: 'producto', icon: 'fa-box-open', value: budget?.items?.length ? budget.items.map(i => i.name).filter(Boolean).join(', ') : null },
    { key: 'fecha', icon: 'fa-calendar', value: formatFechaAR(budget?.deliveryDate || budget?.date) || null },
    { key: 'diasVencido', icon: 'fa-triangle-exclamation', value: diasVencido !== null ? String(diasVencido) : null },
    { key: 'linkPago', icon: 'fa-link', value: linkPago },
  ]

  return (
    <div className="msg-vars-panel" style={{
      position: 'sticky', top: 72, background: 'var(--surface)', borderRadius: 16,
      border: '1px solid var(--border)', padding: '18px 20px',
      boxShadow: P.shadow, width: 240, flexShrink: 0,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 14 }}>
        <div style={{ width: 26, height: 26, borderRadius: 8, background: P.accentSoft, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <i className="fa fa-code" style={{ color: P.accent, fontSize: 11 }} />
        </div>
        <span style={{ fontSize: 11, fontWeight: 700, color: P.text, letterSpacing: '-.02em' }}>Variables activas</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {vars.map(v => (
          <div key={v.key} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <i className={`fa ${v.icon}`} style={{ color: P.textMuted, fontSize: 11, marginTop: 3, width: 14, textAlign: 'center', flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <code style={{ fontSize: 10, fontWeight: 600, color: P.varTag, fontFamily: "'SF Mono','Fira Code',monospace", background: P.varBg, padding: '1px 5px', borderRadius: 4 }}>
                {`{{${v.key}}}`}
              </code>
              <div style={{ fontSize: 11, fontWeight: 600, color: v.value ? P.text : P.textMuted, marginTop: 2, wordBreak: 'break-word', fontStyle: v.value ? 'normal' : 'italic' }}>
                {v.value || 'sin datos'}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ═══════════════════════════════
   Componente principal
═══════════════════════════════ */
export default function Mensajes() {
  const { get, saveEntity, deleteEntity, set, config } = useData()
  const toast   = useToast()
  const confirm = useConfirm()
  const c = config()
  const [activeStage, setActiveStage] = useState('Captación')
  const [modal, setModal] = useState(false)
  const [editModal, setEditModal] = useState(false)
  const [form, setForm] = useState({ stage: 'Captación', title: '', text: '' })
  const etapas = useMemo(
    () => STAGES.filter(e => !STAGE_MODULO[e] || moduloActivo(config(), STAGE_MODULO[e])),
    [config],
  )
  // Si la etapa abierta deja de estar (apagó la mini app sin salir), vuelve a la primera.
  const etapaAbierta = etapas.includes(activeStage) ? activeStage : etapas[0]
  const [activeClient, setActiveClient] = useState(null)

  const clients = get('clients')
  const budgets = get('budgets')

  // Auto-migración: si DEFAULTS_VERSION cambió, reinyectamos los defaults
  // frescos y preservamos los custom del usuario. Esto limpia duplicados viejos
  // y aplica mejoras sin que el usuario tenga que apretar "Restaurar".
  useEffect(() => {
    const storedVersion = leerVersionPlantillas()
    const stored = get('waTemplates') || []
    if (stored.length === 0) {
      const base = Date.now()
      const defaults = getDefaultTemplates(c.tipoVenta)
      set('waTemplates', defaults.map((t, i) => ({ ...t, id: base + i })))
      dbW(VERSION_KEY, DEFAULTS_VERSION)
      return
    }
    if (storedVersion >= DEFAULTS_VERSION) return
    const userMade = stored.filter(t => !t.isDefault)
    const base = Date.now()
    const fresh = getDefaultTemplates(c.tipoVenta).map((t, i) => ({ ...t, id: base + i }))
    set('waTemplates', [...fresh, ...userMade])
    dbW(VERSION_KEY, DEFAULTS_VERSION)
    if (userMade.length > 0) {
      toast(`Plantillas actualizadas · ${userMade.length} mensajes propios conservados`, 'ok')
    } else {
      toast('Plantillas actualizadas con nuevas variantes de cobro', 'ok')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.tipoVenta])

  const templates = useMemo(() => {
    return get('waTemplates') || []
  }, [get('waTemplates').length, c.tipoVenta])

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        if (editModal) { setEditModal(false); return }
        if (modal) { setModal(false); return }
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [editModal, modal])

  const clientBudget = useMemo(() => {
    if (!activeClient) return null
    return budgets
      .filter(b => b.company === activeClient.company || b.contact === activeClient.contact)
      .sort((a, b) => b.id - a.id)[0] || null
  }, [activeClient, budgets])

  const replaceVars = (text) => {
    const nombre = activeClient?.contact || ''
    const empresa = activeClient?.company || ''
    const wa = activeClient?.wa || ''
    const negocio = c.businessName || 'ANMA'
    const precio = clientBudget ? fmt(clientBudget.totalFinal || clientBudget.total) : ''
    const producto = clientBudget?.items?.length ? clientBudget.items.map(i => i.name).filter(Boolean).join(', ') : ''
    const fecha = formatFechaAR(clientBudget?.deliveryDate || clientBudget?.date)
    const seniaN = clientBudget ? (Number(clientBudget.depositFinal || clientBudget.depositAmt) || 0) : 0
    const totalN = clientBudget ? (Number(clientBudget.totalFinal || clientBudget.total) || 0) : 0
    /* Mismo criterio que el panel de variables: contra lo cobrado, no contra la senia */
    const pagosC = Array.isArray(clientBudget?.payments) ? clientBudget.payments : []
    const cobradoC = pagosC.length > 0 ? pagosC.reduce((s2, p) => s2 + (Number(p.amount) || 0), 0) : seniaN
    const saldo = clientBudget && (totalN - cobradoC) > 0 ? fmt(totalN - cobradoC) : ''
    const seña = clientBudget && seniaN > 0 ? fmt(seniaN) : ''
    const deliveryISO = clientBudget?.deliveryDate
    const dd = deliveryISO ? Math.ceil((new Date(deliveryISO + 'T00:00') - new Date()) / 86400000) : null
    const diasVencido = dd !== null && dd < 0 ? String(Math.abs(dd)) : ''
    const linkPago = c.linkPago || c.mpLink || ''
    return text
      .replace(/{{nombre}}/gi, nombre)
      .replace(/{{empresa}}/gi, empresa)
      .replace(/{{negocio}}/gi, negocio)
      .replace(/{{precio}}/gi, precio)
      .replace(/{{producto}}/gi, producto)
      .replace(/{{fecha}}/gi, fecha)
      .replace(/{{saldo}}/gi, saldo)
      .replace(/{{se[ñn]a}}/gi, seña)
      .replace(/{{diasVencido}}/gi, diasVencido)
      .replace(/{{linkPago}}/gi, linkPago)
      .replace(/{{wa}}/gi, wa)
  }

  const unresolvedCount = (text) => {
    const resolved = replaceVars(text)
    const remaining = resolved.match(/{{[^}]+}}/g)
    return remaining ? remaining.length : 0
  }

  const stageTemplates = templates.filter(t => t.stage === etapaAbierta)
  const setF = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const openNew = () => { setForm({ stage: etapaAbierta, title: '', text: '' }); setModal(true) }
  const openEdit = (t) => { setForm({ ...t }); setEditModal(true) }

  const saveMsg = () => {
    if (!form.title || !form.text) { toast('Completá título y texto.', 'er'); return }
    saveEntity('waTemplates', form)
    setModal(false); setEditModal(false); toast('Mensaje guardado', 'ok')
  }

  const deleteMsg = (id) => confirm('¿Eliminar este mensaje?', () => { deleteEntity('waTemplates', id); toast('Mensaje eliminado', 'in') })

  const restoreDefaults = () => confirm('¿Restaurar los mensajes originales de ANMA? Tus mensajes personalizados se mantienen.', () => {
    const stored = get('waTemplates') || []
    const userMade = stored.filter(t => !t.isDefault)
    const base = Date.now()
    const fresh = getDefaultTemplates(c.tipoVenta).map((t, i) => ({ ...t, id: base + i }))
    set('waTemplates', [...fresh, ...userMade])
    toast(`Plantillas restablecidas · ${userMade.length} mensajes propios conservados`, 'ok')
  })

  const copyText = (text) => {
    const final = replaceVars(text)
    navigator.clipboard.writeText(final).then(() => {
      const pending = unresolvedCount(text)
      toast(pending > 0 ? `Copiado con ${pending} variable${pending > 1 ? 's' : ''} sin completar` : 'Mensaje copiado', pending > 0 ? 'in' : 'ok')
    })
  }

  const sendWA = (text) => {
    const final = replaceVars(text)
    const waNum = activeClient?.wa ? activeClient.wa.replace(/\D/g, '') : ''
    const encoded = encodeURIComponent(final)
    window.open(waNum ? `https://wa.me/${waNum}?text=${encoded}` : `https://wa.me/?text=${encoded}`, '_blank')
  }

  /* ── Botón de icono genérico (gris por defecto, color en hover) ── */
  const IconBtn = ({ icon, title, onClick, hoverBg, hoverColor, hoverBorder }) => (
    <button onClick={onClick} title={title}
      style={{
        width: 32, height: 32, borderRadius: 10, border: '1px solid var(--border)',
        background: 'var(--surface)', color: P.textMuted, fontSize: 12,
        cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all .15s ease', flexShrink: 0,
      }}
      onMouseEnter={e => { e.currentTarget.style.background = hoverBg; e.currentTarget.style.color = hoverColor; e.currentTarget.style.borderColor = hoverBorder }}
      onMouseLeave={e => { e.currentTarget.style.background = 'var(--surface)'; e.currentTarget.style.color = P.textMuted; e.currentTarget.style.borderColor = 'var(--border)' }}>
      <i className={`fa ${icon}`} />
    </button>
  )

  /* ── Modal de formulario reutilizable ── */
  const FormModal = ({ title, icon, iconColor, onClose }) => (
    <div className="modal-bg open" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal modal-lg" style={{ borderRadius: 20, border: '1px solid var(--border)', boxShadow: '0 20px 60px rgba(0,0,0,.1)' }}>
        <div className="mh">
          <h3><i className={`fa ${icon}`} style={{ color: iconColor, marginRight: 8 }} />{title}</h3>
          <button className="mclose" onClick={onClose}><i className="fa fa-xmark" /></button>
        </div>
        <div className="grid2">
          <div className="fg"><label>Etapa</label>
            <select value={form.stage} onChange={e => setF('stage', e.target.value)}>
              {etapas.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="fg"><label>Título *</label><input type="text" value={form.title} onChange={e => setF('title', e.target.value)} placeholder="Ej: Bienvenida inicial" /></div>
        </div>
        <div className="fg">
          <label>Texto del mensaje *</label>
          <textarea value={form.text} onChange={e => setF('text', e.target.value)} rows={8}
            placeholder="Hola {{nombre}}, soy de {{negocio}}..."
            style={{ lineHeight: 1.7 }} />
        </div>
        <div style={{ background: 'var(--surface2)', borderRadius: 10, padding: '10px 14px', marginTop: 4, fontSize: 11, color: P.textSoft, border: '1px solid var(--border)' }}>
          <b style={{ color: P.text }}>Variables:</b>{' '}
          {['nombre', 'empresa', 'negocio', 'producto', 'precio', 'saldo', 'seña', 'fecha', 'diasVencido', 'linkPago'].map((v, i) => (
            <span key={v}>{i > 0 && ' · '}<code style={{ color: P.varTag, fontFamily: "'SF Mono','Fira Code',monospace", fontSize: 10, background: P.varBg, padding: '1px 4px', borderRadius: 3 }}>{`{{${v}}}`}</code></span>
          ))}
        </div>
        <div className="mfooter">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-sm" onClick={saveMsg}
            style={{ background: P.accent, color: '#fff', border: 'none', borderRadius: 10 }}>
            <i className="fa fa-floppy-disk" /> Guardar
          </button>
        </div>
      </div>
    </div>
  )

  // ── Detector: templates desactualizados para el tipoVenta actual ──
  // Por usuario, igual que la version: si lo descarta A, B tiene que verlo igual.
  const dismissKey = `tpls_outdated_dismissed_${c.tipoVenta || 'none'}`
  const [bannerDismissed, setBannerDismissed] = useState(() => db(dismissKey, false) === true)
  const showOutdated = !bannerDismissed && templatesAreOutdated(templates, c.tipoVenta)
  const applyTemplatesUpdate = () => {
    if (window.confirm(`¿Reemplazar tus mensajes actuales por los sugeridos para ${c.tipoVenta === 'minorista' ? 'venta minorista (cliente final)' : 'venta mayorista (empresas)'}?\n\nLos mensajes que hayas customizado se perderán. Los nuevos están adaptados al tono de tu modelo comercial.`)) {
      const defaults = getDefaultTemplates(c.tipoVenta)
      const withIds = defaults.map((t, i) => ({ ...t, id: Date.now() + i }))
      set('waTemplates', withIds)
      toast('Mensajes actualizados al modelo comercial actual', 'ok')
      dbDel(dismissKey)
    }
  }
  const dismissTemplatesBanner = () => {
    dbW(dismissKey, true)
    setBannerDismissed(true)
  }

  return (
    <div className="page active" style={{ animation: 'pgIn .2s ease both' }}>
      {/* Banner: templates desactualizados para el modelo comercial */}
      {showOutdated && (
        <div style={{
          background: 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)',
          border: '1px solid #F59E0B', borderRadius: 12,
          padding: '12px 16px', margin: '0 0 12px',
          display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
        }}>
          <i className="fa fa-comment-dots" style={{ color: '#B45309', fontSize: 18, flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 220, fontSize: 12.5, color: '#78350F', lineHeight: 1.5 }}>
            <b>Tus mensajes parecen ser de venta mayorista, pero tu modelo es minorista.</b>
            <br/>
            <span style={{ opacity: .85 }}>Tenemos 12 mensajes adaptados al tono cercano de venta directa al cliente. ¿Querés actualizarlos?</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <button onClick={dismissTemplatesBanner}
              style={{ background: 'transparent', border: '1px solid #D97706', color: '#92400E', padding: '7px 14px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
              Ahora no
            </button>
            <button onClick={applyTemplatesUpdate}
              style={{ background: '#D97706', border: 'none', color: '#fff', padding: '7px 14px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
              <i className="fa fa-wand-magic-sparkles" /> Aplicar nuevos
            </button>
          </div>
        </div>
      )}
      {/* ── Header compacto: título + acciones alineadas ── */}
      <div className="ph msg-ph">
        <div className="ph-left">
          <h2>Mensajes</h2>
        </div>
        <div className="ph-right">
          <button className="btn btn-ghost btn-sm msg-btn-restore" onClick={restoreDefaults} style={{ borderRadius: 10 }} title="Restaurar mensajes originales">
            <i className="fa fa-rotate-left" /><span className="desc-txt"> Restaurar</span>
          </button>
          <button className="btn btn-sm msg-btn-new" onClick={openNew}
            style={{ background: P.accent, color: '#fff', border: 'none', borderRadius: 10, boxShadow: '0 4px 12px rgba(37,211,102,.2)' }}>
            <i className="fa fa-plus" /><span className="msg-btn-new-lbl"> Nuevo mensaje</span>
          </button>
        </div>
      </div>

      {/* ── Selector de cliente — sin label header en mobile ── */}
      <div className="msg-cli-block" style={{ marginBottom: 16, maxWidth: 480 }}>
        <div className="msg-cli-label" style={{ fontSize: 10, fontWeight: 600, color: P.textMuted, letterSpacing: '.5px', textTransform: 'uppercase', marginBottom: 6 }}>
          <i className="fa fa-user-tie" style={{ marginRight: 5 }} />Cliente activo
        </div>
        <ClientSelector clients={clients} selected={activeClient} onSelect={setActiveClient} onClear={() => setActiveClient(null)} />
      </div>

      {/* ── Tabs de etapas — mobile: icon-only inactivos, activo con label ── */}
      <div className="msg-stage-tabs" style={{
        display: 'flex', gap: 2, background: 'var(--surface2)', border: '1px solid var(--border)',
        borderRadius: 14, padding: 4, marginBottom: 20,
      }}>
        {etapas.map(s => {
          const isActive = etapaAbierta === s
          const count = templates.filter(t => t.stage === s).length
          return (
            <button key={s} onClick={() => setActiveStage(s)}
              className={`msg-stage-tab${isActive ? ' active' : ''}`}
              title={s}
              style={{
                padding: '8px 14px', borderRadius: 10, border: 'none', fontSize: 12, fontWeight: 600,
                cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 6,
                transition: 'all .15s ease',
                background: isActive ? 'var(--surface)' : 'transparent',
                color: isActive ? P.accent : P.textSoft,
                boxShadow: isActive ? P.shadow : 'none',
              }}>
              <i className={`fa ${STAGE_ICONS[s]}`} style={{ fontSize: 11 }} />
              <span className="msg-stage-lbl">{s}</span>
              <span className="msg-stage-count" style={{
                fontSize: 9, fontWeight: 700, minWidth: 16, textAlign: 'center',
                padding: '1px 5px', borderRadius: 10,
                background: isActive ? P.accentSoft : 'var(--surface3)',
                color: isActive ? P.accent : P.textMuted,
              }}>{count}</span>
            </button>
          )
        })}
      </div>

      {/* ── Layout: Cards + Variables panel sticky ── */}
      <div className="msg-layout" style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>

        {/* Cards grid */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {stageTemplates.length ? (
            <div className="msg-cards-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 16 }}>
              {stageTemplates.map(t => {
                const pending = activeClient ? unresolvedCount(t.text) : 0
                return (
                  <div key={t.id} style={{
                    background: P.card, border: `1px solid ${P.cardBorder}`, borderRadius: 16,
                    padding: 0, boxShadow: P.shadow, transition: 'all .2s ease', overflow: 'hidden',
                    display: 'flex', flexDirection: 'column',
                  }}
                    onMouseEnter={e => { e.currentTarget.style.boxShadow = P.shadowHover; e.currentTarget.style.transform = 'translateY(-3px)' }}
                    onMouseLeave={e => { e.currentTarget.style.boxShadow = P.shadow; e.currentTarget.style.transform = '' }}>

                    {/* Card header */}
                    <div style={{ padding: '16px 18px 12px', borderBottom: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: P.text, flex: 1, minWidth: 0, letterSpacing: '-.02em' }}>
                          {t.title}
                        </div>
                        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                          {activeClient && pending === 0 && (
                            <span style={{ fontSize: 9, fontWeight: 700, color: P.accent, background: P.accentSoft, padding: '2px 8px', borderRadius: 10, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 3 }}>
                              <i className="fa fa-circle-check" style={{ fontSize: 8 }} />Listo
                            </span>
                          )}
                          {activeClient && pending > 0 && (
                            <span style={{ fontSize: 9, fontWeight: 600, color: '#d97706', background: '#fffbeb', padding: '2px 8px', borderRadius: 10, whiteSpace: 'nowrap' }}>
                              {pending} pendiente{pending > 1 ? 's' : ''}
                            </span>
                          )}
                          {t.isDefault && (
                            <span style={{ fontSize: 9, fontWeight: 600, color: P.textMuted, background: 'var(--surface2)', padding: '2px 8px', borderRadius: 10, whiteSpace: 'nowrap' }}>
                              Original
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Bubble */}
                    <div style={{ padding: '14px 18px', flex: 1 }}>
                      <div style={{
                        background: P.bubble, border: `1px solid ${P.bubbleBorder}`,
                        borderRadius: '4px 14px 14px 14px', padding: '14px 16px',
                        fontSize: 12.5, color: P.text,
                      }}>
                        {activeClient
                          ? <HighlightedText text={replaceVars(t.text)} />
                          : <HighlightedText text={t.text} />
                        }
                      </div>
                    </div>

                    {/* Footer */}
                    <div style={{ padding: '12px 18px 16px', display: 'flex', gap: 6, borderTop: '1px solid var(--border)', alignItems: 'center' }}>
                      <button onClick={() => copyText(t.text)}
                        style={{
                          flex: 1, padding: '8px 0', borderRadius: 10, border: '1px solid var(--border)',
                          background: 'var(--surface)', color: P.textSoft, fontSize: 11, fontWeight: 600,
                          cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center',
                          justifyContent: 'center', gap: 5, transition: 'all .15s ease',
                        }}
                        onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface2)'; e.currentTarget.style.borderColor = 'var(--border2)' }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'var(--surface)'; e.currentTarget.style.borderColor = 'var(--border)' }}>
                        <i className="fa fa-copy" /> Copiar
                      </button>
                      <button onClick={() => sendWA(t.text)}
                        style={{
                          flex: 1, padding: '8px 0', borderRadius: 10, border: `1px solid ${P.accent}`,
                          background: P.accent, color: '#fff', fontSize: 11, fontWeight: 600,
                          cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center',
                          justifyContent: 'center', gap: 5, transition: 'all .15s ease',
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = '#1DA851'}
                        onMouseLeave={e => e.currentTarget.style.background = P.accent}>
                        <i className="fa-brands fa-whatsapp" /> {activeClient?.wa ? 'Enviar directo' : 'Enviar'}
                      </button>
                      <IconBtn icon="fa-pen" title="Editar" onClick={() => openEdit(t)} hoverBg="#FBF4EC" hoverColor="#2E8BD6" hoverBorder="#2E8BD6" />
                      <IconBtn icon="fa-trash" title="Eliminar" onClick={() => deleteMsg(t.id)} hoverBg="#fef2f2" hoverColor="#dc2626" hoverBorder="#fca5a5" />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '48px 20px', color: P.textMuted }}>
              <div style={{ width: 56, height: 56, borderRadius: 16, background: P.accentSoft, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px', fontSize: 22 }}>
                <i className="fa-brands fa-whatsapp" style={{ color: P.accent }} />
              </div>
              <h4 style={{ fontSize: 15, fontWeight: 700, color: P.text, marginBottom: 4 }}>Sin mensajes en "{etapaAbierta}"</h4>
              <p style={{ fontSize: 12, marginBottom: 14 }}>Creá un template para esta etapa</p>
              <button className="btn btn-sm" onClick={openNew}
                style={{ background: P.accent, color: '#fff', border: 'none', borderRadius: 10 }}>
                <i className="fa fa-plus" /> Agregar mensaje
              </button>
            </div>
          )}
        </div>

        {/* Variables panel sticky */}
        {activeClient && (
          <VariablesPanel client={activeClient} config={c} budget={clientBudget} />
        )}
      </div>

      {/* ── Modals ── */}
      {modal && <FormModal title="Nuevo mensaje" icon="fa-brands fa-whatsapp" iconColor={P.accent} onClose={() => setModal(false)} />}
      {editModal && <FormModal title="Editar mensaje" icon="fa-pen" iconColor="#2E8BD6" onClose={() => setEditModal(false)} />}
    </div>
  )
}
