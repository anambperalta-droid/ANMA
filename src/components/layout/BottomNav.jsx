import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { prefetchRoute } from '../../lib/routes'
import { useData } from '../../context/DataContext'
import { rutaActiva } from '../../lib/modulos'

const TABS = [
  { path: '/',            icon: 'fa-house',    label: 'Inicio',    perm: 'dashboard.view' },
  { path: '/clientes',    icon: 'fa-users',    label: 'Clientes',  perm: 'cliente.view' },
  { path: '/pedido',      icon: 'fa-plus',     label: 'Pedido',    perm: 'pedido.create', fab: true },
  { path: '/catalogo',    icon: 'fa-cube',     label: 'Productos', perm: 'catalogo.view' },
  { path: null,           icon: 'fa-grid-2',   label: 'Más',       always: true },
]

export default function BottomNav({ onMore }) {
  const loc   = useLocation()
  const nav   = useNavigate()
  const { can } = useAuth()
  const { config } = useData()
  const cfgActual = config()

  return (
    <nav className="bottom-nav" role="navigation" aria-label="Navegación principal">
      {TABS.map((t, i) => {
        // permisos
        if (t.perm && !can(t.perm) && !t.always) return null
        // sección apagada: la pestaña no se dibuja (la barra queda con menos
        // slots, que es honesto; "Más" siempre está por `always`)
        if (t.path && !t.always && !rutaActiva(cfgActual, t.path)) return null

        const isActive = t.path
          ? (t.path === '/' ? loc.pathname === '/' : loc.pathname.startsWith(t.path))
          : false

        if (t.fab) return (
          <button
            key={i}
            onClick={() => {
              // FAB contextual: en /insumos abre modal de nuevo insumo (evento custom
              // que Insumos.jsx escucha) en vez de navegar a /presupuesto. Evita
              // tener 2 FABs compitiendo (uno flotante del componente y este central).
              if (loc.pathname.startsWith('/insumos')) {
                window.dispatchEvent(new Event('anma:new-insumo'))
                return
              }
              nav(t.path)
            }}
            onTouchStart={() => prefetchRoute(t.path)}
            onMouseEnter={() => prefetchRoute(t.path)}
            className="bn-fab"
            aria-label={loc.pathname.startsWith('/insumos') ? 'Nuevo insumo' : t.label}
          >
            <i className={`fa ${t.icon}`} />
          </button>
        )

        if (!t.path) return (
          <button
            key={i}
            onClick={onMore}
            className={`bn-item${isActive ? ' active' : ''}`}
            aria-label={t.label}
          >
            <i className={`fa ${t.icon}`} />
            <span>{t.label}</span>
          </button>
        )

        return (
          <button
            key={i}
            onClick={() => nav(t.path)}
            onTouchStart={() => prefetchRoute(t.path)}
            onMouseEnter={() => prefetchRoute(t.path)}
            className={`bn-item${isActive ? ' active' : ''}`}
            aria-label={t.label}
          >
            <i className={`fa ${t.icon}`} />
            <span>{t.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
