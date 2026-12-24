/**
 * ProgramaTab — La bandeja de "Los primeros".
 *
 * Las solicitudes de /primeros no se pueden leer desde el navegador: la tabla
 * tiene RLS sin politicas y REVOKE para anon y authenticated, porque son
 * datos de contacto de gente que todavia no es cliente. Las trae
 * /api/primeros, que valida que el JWT sea de un admin y entra con service
 * role.
 *
 * No es una tabla: es una cola de trabajo. Cada solicitud se lee entera —el
 * rubro, lo que quiere ordenar, y sobre todo lo que escribio con sus propias
 * palabras— y se responde por WhatsApp. Por eso los dos mensajes ya escritos:
 * el primer contacto y el del acceso. Escribir el mismo mensaje veinte veces
 * es como se pierde el programa.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../../lib/supabase'
import { parseText } from '../../../lib/importParser'
import { useToast } from '../../../context/ToastContext'

const LINK_INVITACION = 'https://anmahub.com/primeros'
const LINK_ACCESO = 'https://anmahub.com/app/registro?p=primeros'

const ESTADOS = [
  { id: 'nuevo',      label: 'Sin contestar', color: '#B45309', fondo: '#FEF3C7' },
  { id: 'contactado', label: 'Le escribí',    color: '#1D4ED8', fondo: '#DBEAFE' },
  { id: 'adentro',    label: 'Entró',         color: '#047857', fondo: '#D1FAE5' },
  { id: 'descartado', label: 'No va',         color: '#6B7280', fondo: '#F3F4F6' },
]
const estadoDe = (id) => ESTADOS.find(e => e.id === id) || ESTADOS[0]

/* Las mismas cuatro del Importador. `tipo` es lo que entiende el parser. */
const CARGABLES = [
  { key: 'clients',   tipo: 'clientes',    label: 'Clientes',   headers: 'Empresa, Contacto, WhatsApp, Email, Rubro, Notas' },
  { key: 'products',  tipo: 'productos',   label: 'Catálogo',   headers: 'Nombre, Categoría, Costo, Precio B2C, Precio B2B, Stock, Stock mín, Proveedor, SKU' },
  { key: 'suppliers', tipo: 'proveedores', label: 'Proveedores', headers: 'Nombre, Contacto, WhatsApp, Rubro, Email, Notas' },
  { key: 'insumos',   tipo: 'insumos',     label: 'Insumos',    headers: 'Nombre, Categoría, Costo, Stock, Stock mín, Unidad, Proveedor' },
]

const RUBROS = {
  indumentaria: 'Indumentaria',
  tecnologia:   'Tecnología',
  decoracion:   'Decoración y bazar',
  almacen:      'Almacén y distribución',
  servicios:    'Servicios',
  otro:         'Otro rubro',
}

const cuando = (iso) => {
  if (!iso) return '—'
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (dias === 0) return 'hoy'
  if (dias === 1) return 'ayer'
  if (dias < 30) return `hace ${dias} días`
  return new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })
}

/* ── Los dos mensajes. Primera persona, como el resto del programa ── */
function msgPrimerContacto(r) {
  const quien = (r.nombre || '').split(' ')[0] || ''
  return `Hola ${quien}, soy Ana de ANMA Hub. Recibí tu solicitud para el programa Los primeros${r.negocio ? ` de ${r.negocio}` : ''}.\n\n`
    + `Te cuento cómo seguimos: me pasás tu lista de precios y tu cartera de clientes en el formato que tengas —planilla, PDF o fotos— y las dejo cargadas antes de que entres. Después coordinamos media hora para configurarlo según cómo trabajás.\n\n`
    + `¿Te sirve que arranquemos esta semana?`
}

function msgAcceso(r) {
  const quien = (r.nombre || '').split(' ')[0] || ''
  return `${quien}, ya está todo cargado. Entrás por acá:\n\n${LINK_ACCESO}\n\n`
    + `Ese link es el que te da los 30 días, así que entrá desde ahí la primera vez. Creás la cuenta con tu mail y ya te va a aparecer tu catálogo adentro.\n\n`
    + `Cualquier cosa que no se entienda, escribime por acá.`
}

const waHref = (r, texto) => `https://wa.me/${r.whatsapp}?text=${encodeURIComponent(texto)}`

/**
 * El modal de "dejarle los datos cargados". Usa el MISMO parser que el
 * Importador de la app, asi que entiende lo mismo: pegar de Excel, CSV,
 * separado por comas o por tabs. Y antes de escribir nada muestra que va a
 * pasar, porque esto toca la cuenta de otra persona.
 */
function CargarDatos({ solicitud, onCerrar, onHecho, llamar }) {
  const [entidad, setEntidad] = useState('products')
  const [texto, setTexto] = useState('')
  const [resumen, setResumen] = useState(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  const def = CARGABLES.find(c => c.key === entidad)

  const filas = useMemo(() => {
    if (!texto.trim()) return []
    try {
      return (parseText(texto, def.tipo).filas || [])
        .filter(f => f._status !== 'empty')
        // `_raw` es la linea entera, otra vez: no hace falta mandarla.
        .map(({ _raw, _row, ...resto }) => resto)
    } catch {
      return []
    }
  }, [texto, def.tipo])

  const pedir = async (dryRun) => {
    setCargando(true); setError('')
    try {
      const json = await llamar('POST', {
        accion: 'cargar-datos', id: solicitud.id, entidad, filas, dryRun,
      })
      if (dryRun) setResumen(json)
      else onHecho(json)
    } catch (e) {
      setError(e.message)
      setResumen(null)
    } finally {
      setCargando(false)
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(17,12,28,.55)', zIndex: 60,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }} onClick={onCerrar}>
      <div className="card" style={{ maxWidth: 620, width: '100%', maxHeight: '88vh', overflowY: 'auto', padding: 20 }}
           onClick={(e) => e.stopPropagation()}>
        <h3 style={{ margin: 0, fontSize: 18 }}>
          Cargarle los datos a {solicitud.negocio || solicitud.nombre}
        </h3>
        <p style={{ fontSize: 13, color: '#6B7280', margin: '6px 0 16px', lineHeight: 1.5 }}>
          Lo que pegues acá entra en <b>su</b> cuenta. Se suma a lo que ya tenga: nada se borra,
          y lo que coincida por nombre se actualiza.
        </p>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {CARGABLES.map(c => (
            <button key={c.key} className={`admin-tab ${entidad === c.key ? 'active' : ''}`}
                    onClick={() => { setEntidad(c.key); setResumen(null) }}>
              {c.label}
            </button>
          ))}
        </div>

        <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 6 }}>
          Columnas que entiende: <code style={{ fontSize: 11.5 }}>{def.headers}</code>
        </div>
        <textarea
          value={texto}
          onChange={(e) => { setTexto(e.target.value); setResumen(null) }}
          rows={8}
          placeholder={`Pegá acá la lista tal como la tengas.\nUna fila por ${def.label.toLowerCase().replace(/s$/, '')}, separada por comas o por tabulaciones.`}
          style={{ width: '100%', fontSize: 13, padding: 10, borderRadius: 8, border: '1px solid #E5E7EB', fontFamily: 'monospace', resize: 'vertical' }}
        />

        <div style={{ fontSize: 12.5, color: filas.length ? '#047857' : '#9CA3AF', marginTop: 6 }}>
          {texto.trim()
            ? (filas.length
                ? <><i className="fa fa-check" /> {filas.length} {filas.length === 1 ? 'fila reconocida' : 'filas reconocidas'}</>
                : <><i className="fa fa-triangle-exclamation" /> No pude reconocer ninguna fila. Revisá que tenga las columnas de arriba.</>)
            : 'Todavía no pegaste nada.'}
        </div>

        {error && (
          <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', padding: 10, borderRadius: 8, marginTop: 12, fontSize: 13 }}>
            {error}
          </div>
        )}

        {resumen && (
          <div style={{ background: '#F5F3FF', border: '1px solid #DDD6FE', padding: 12, borderRadius: 8, marginTop: 12, fontSize: 13, lineHeight: 1.6 }}>
            <b>Esto es lo que va a pasar en la cuenta de {resumen.negocio}:</b><br />
            Tenía {resumen.tenia}. Se agregan <b>{resumen.nuevos}</b>
            {resumen.actualizados ? <> y se actualizan <b>{resumen.actualizados}</b> que ya estaban</> : null}
            {resumen.omitidos ? <>; {resumen.omitidos} se saltean por estar vacías</> : null}.
            Queda con <b>{resumen.queda}</b>.
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
          {!resumen && (
            <button className="btn btn-primary" disabled={!filas.length || cargando} onClick={() => pedir(true)}>
              {cargando ? 'Mirando…' : 'Ver qué va a pasar'}
            </button>
          )}
          {resumen && (
            <button className="btn btn-primary" disabled={cargando} onClick={() => pedir(false)}>
              {cargando ? 'Cargando…' : `Cargar en la cuenta de ${resumen.negocio}`}
            </button>
          )}
          <button className="btn btn-secondary" onClick={onCerrar}>Cancelar</button>
        </div>
      </div>
    </div>
  )
}

export default function ProgramaTab() {
  const { toast } = useToast()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [pendiente, setPendiente] = useState(false)
  const [filtro, setFiltro] = useState('todos')
  const [guardando, setGuardando] = useState(null)
  const [notaAbierta, setNotaAbierta] = useState(null)
  const [notaTexto, setNotaTexto] = useState('')
  const [cargarPara, setCargarPara] = useState(null)

  const llamar = useCallback(async (metodo, body) => {
    const { data: { session } } = await supabase.auth.getSession()
    const token = session?.access_token
    if (!token) throw new Error('Se cerró la sesión. Volvé a entrar.')
    const resp = await fetch('/api/primeros', {
      method: metodo,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    const json = await resp.json().catch(() => ({ ok: false }))
    if (!json.ok) throw new Error(json.message || 'No se pudo.')
    return json
  }, [])

  const cargar = useCallback(async () => {
    setLoading(true); setErr('')
    try {
      const json = await llamar('GET')
      setRows(json.rows || [])
      setPendiente(!!json.pendiente)
    } catch (e) {
      setErr(e.message)
    } finally {
      setLoading(false)
    }
  }, [llamar])

  useEffect(() => { cargar() }, [cargar])

  const cambiar = async (id, cambios) => {
    setGuardando(id)
    // Optimista: la fila se mueve ya. Si falla, vuelve y se avisa.
    const antes = rows
    setRows(rs => rs.map(r => (r.id === id ? { ...r, ...cambios } : r)))
    try {
      await llamar('POST', { id, ...cambios })
    } catch (e) {
      setRows(antes)
      toast(e.message, 'er')
    } finally {
      setGuardando(null)
    }
  }

  const copiar = async (texto, que) => {
    try {
      await navigator.clipboard.writeText(texto)
      toast(`${que} copiado.`, 'in')
    } catch {
      toast('No se pudo copiar. Copialo a mano.', 'er')
    }
  }

  const cuentas = useMemo(() => {
    const c = { nuevo: 0, contactado: 0, adentro: 0, descartado: 0 }
    rows.forEach(r => { c[r.estado] = (c[r.estado] || 0) + 1 })
    return c
  }, [rows])

  const visibles = useMemo(() => {
    const lista = filtro === 'todos' ? rows : rows.filter(r => r.estado === filtro)
    // Las que esperan respuesta, primero. Despues por fecha.
    const orden = { nuevo: 0, contactado: 1, adentro: 2, descartado: 3 }
    return [...lista].sort((a, b) =>
      (orden[a.estado] ?? 9) - (orden[b.estado] ?? 9) ||
      new Date(b.created_at) - new Date(a.created_at))
  }, [rows, filtro])

  return (
    <div>
      {/* ── El link que hay que mandar ────────────────────────────────── */}
      <div className="admin-mcard" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.05em', textTransform: 'uppercase', color: '#6B7280' }}>
            La invitación
          </div>
          <div style={{ fontFamily: 'monospace', fontSize: 13, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {LINK_INVITACION}
          </div>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={() => copiar(LINK_INVITACION, 'El link')}>
          <i className="fa fa-copy" /> Copiar invitación
        </button>
        <button className="btn btn-secondary btn-sm" onClick={() => copiar(LINK_ACCESO, 'El link de acceso')} title="El que da los 30 días">
          <i className="fa fa-key" /> Copiar acceso
        </button>
        <button className="btn btn-secondary btn-sm" onClick={cargar} disabled={loading}>
          <i className={`fa fa-rotate${loading ? ' fa-spin' : ''}`} /> Actualizar
        </button>
      </div>

      {err && (
        <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', padding: 10, borderRadius: 8, marginBottom: 12, fontSize: 13 }}>
          <i className="fa fa-triangle-exclamation" style={{ marginRight: 6 }} />{err}
        </div>
      )}

      {pendiente && (
        <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', padding: 12, borderRadius: 8, marginBottom: 12, fontSize: 13, lineHeight: 1.5 }}>
          <b>Falta crear la tabla.</b> Las solicitudes te siguen llegando por mail, pero no quedan
          guardadas. Corré <code>SUPABASE_PROGRAMA_PRIMEROS.sql</code> en Supabase → SQL Editor.
        </div>
      )}

      {/* ── Filtros, que son también el pulso ─────────────────────────── */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        <button className={`admin-tab ${filtro === 'todos' ? 'active' : ''}`} onClick={() => setFiltro('todos')}>
          Todas <span className="chip">{rows.length}</span>
        </button>
        {ESTADOS.map(e => (
          <button key={e.id} className={`admin-tab ${filtro === e.id ? 'active' : ''}`} onClick={() => setFiltro(e.id)}>
            {e.label} <span className="chip">{cuentas[e.id] || 0}</span>
          </button>
        ))}
      </div>

      {loading && <div className="sk sk-kpi" style={{ height: 120 }} />}

      {!loading && !visibles.length && (
        <div className="admin-mcard" style={{ display: 'block', textAlign: 'center', padding: '34px 20px', color: '#6B7280', fontSize: 14, lineHeight: 1.6 }}>
          {rows.length
            ? <>No hay ninguna acá. Probá con otro filtro.</>
            : <>Todavía no se anotó nadie.<br />Mandá <b>anmahub.com/primeros</b> a quien quieras invitar: cuando completen el formulario, aparecen en esta lista y te llega un mail.</>}
        </div>
      )}

      {/* ── La cola ───────────────────────────────────────────────────── */}
      {visibles.map(r => {
        const est = estadoDe(r.estado)
        const rubro = RUBROS[r.rubro] || r.rubro || '—'
        return (
          <div key={r.id} className="admin-mcard" style={{ display: 'block', marginBottom: 10, opacity: r.estado === 'descartado' ? .6 : 1 }}>
            {/* Cabecera */}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <b style={{ fontSize: 15 }}>{r.negocio || r.nombre}</b>
              {r.negocio && <span style={{ fontSize: 13, color: '#6B7280' }}>{r.nombre}</span>}
              <span style={{
                fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99,
                color: est.color, background: est.fondo,
              }}>{est.label}</span>
              <span style={{ marginLeft: 'auto', fontSize: 12, color: '#9CA3AF' }}>
                {rubro} · se anotó {cuando(r.created_at)}
              </span>
            </div>

            {/* Lo que pidió */}
            {(r.intereses?.length || r.miniapps?.length) && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                {(r.intereses || []).map(i => (
                  <span key={i} style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, background: '#F3F4F6', color: '#374151' }}>{i}</span>
                ))}
                {(r.miniapps || []).map(m => (
                  <span key={m} style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, background: '#EDE9FE', color: '#5B21B6', fontWeight: 600 }}>
                    <i className="fa fa-plus" style={{ fontSize: 9, marginRight: 4 }} />{m}
                  </span>
                ))}
              </div>
            )}

            {/* Lo que escribió: es lo que sirve para la llamada */}
            {r.desafio && (
              <div style={{
                marginTop: 10, padding: '10px 12px', borderLeft: '3px solid #DDD6FE',
                background: '#FAFAF9', fontSize: 13.5, lineHeight: 1.55, color: '#374151',
              }}>
                “{r.desafio}”
              </div>
            )}

            {/* Datos y acciones */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
              <a className="btn btn-primary btn-sm" href={waHref(r, msgPrimerContacto(r))} target="_blank" rel="noopener noreferrer"
                 onClick={() => { if (r.estado === 'nuevo') cambiar(r.id, { estado: 'contactado' }) }}>
                <i className="fa-brands fa-whatsapp" /> Primer mensaje
              </a>
              <a className="btn btn-secondary btn-sm" href={waHref(r, msgAcceso(r))} target="_blank" rel="noopener noreferrer"
                 title="Cuando ya le cargaste los datos">
                <i className="fa fa-key" /> Mandarle el acceso
              </a>
              <a className="btn btn-secondary btn-sm" href={`mailto:${r.email}`} title={r.email}>
                <i className="fa fa-envelope" /> Mail
              </a>
              <button className="btn btn-secondary btn-sm" onClick={() => setCargarPara(r)}
                      title="Dejarle el catálogo y los clientes cargados antes de que entre">
                <i className="fa fa-upload" /> Cargarle los datos
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => { setNotaAbierta(notaAbierta === r.id ? null : r.id); setNotaTexto(r.notas || '') }}>
                <i className="fa fa-pen" /> {r.notas ? 'Ver nota' : 'Anotar'}
              </button>
              <select
                value={r.estado}
                disabled={guardando === r.id}
                onChange={(e) => cambiar(r.id, { estado: e.target.value })}
                style={{ marginLeft: 'auto', fontSize: 12, padding: '5px 8px', borderRadius: 7, border: '1px solid #E5E7EB' }}
              >
                {ESTADOS.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
              </select>
            </div>

            {r.notas && notaAbierta !== r.id && (
              <div style={{ marginTop: 8, fontSize: 12.5, color: '#6B7280' }}>
                <i className="fa fa-pen" style={{ marginRight: 6, fontSize: 10 }} />{r.notas}
              </div>
            )}

            {notaAbierta === r.id && (
              <div style={{ marginTop: 10 }}>
                <textarea
                  value={notaTexto}
                  onChange={(e) => setNotaTexto(e.target.value)}
                  rows={3}
                  placeholder="Lo que quieras acordarte: qué te dijo, cuándo quedaron, qué le falta."
                  style={{ width: '100%', fontSize: 13, padding: 10, borderRadius: 8, border: '1px solid #E5E7EB', resize: 'vertical', fontFamily: 'inherit' }}
                />
                <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                  <button className="btn btn-primary btn-sm" disabled={guardando === r.id}
                          onClick={async () => { await cambiar(r.id, { notas: notaTexto }); setNotaAbierta(null) }}>
                    Guardar
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => setNotaAbierta(null)}>Cancelar</button>
                </div>
              </div>
            )}
          </div>
        )
      })}

      {cargarPara && (
        <CargarDatos
          solicitud={cargarPara}
          llamar={llamar}
          onCerrar={() => setCargarPara(null)}
          onHecho={(r) => {
            setCargarPara(null)
            toast(`Listo: ${r.nuevos} ${r.nuevos === 1 ? 'nueva' : 'nuevas'} en la cuenta de ${r.negocio}.`, 'ok')
          }}
        />
      )}
    </div>
  )
}
