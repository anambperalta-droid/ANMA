/**
 * modulos.js — Los módulos de ANMA Hub, repartidos por necesidad del usuario
 *
 * Eje NECESIDAD (qué usás), que no es el eje PRECIO (cuánto pagás). Un comercio
 * que solo quiere controlar stock no tiene por qué ver Logística y Mensajes WA
 * el primer día. Apagar un módulo esconde la puerta, nunca borra el cuarto: los
 * datos quedan intactos y al reencenderlo está todo.
 *
 * Reglas que este archivo sostiene:
 *   - Compatibilidad: si `cfg.modulos` no existe (todos los workspaces de hoy),
 *     TODOS los módulos están activos. Nadie pierde pantallas por deployar esto.
 *   - La base no se apaga nunca y no figura como módulo.
 *   - Un módulo apagado no es un candado: no hay nada que comprar. Es una puerta.
 *
 * Fuente de verdad usada por:
 *   - Sidebar.jsx      (qué entradas se dibujan)
 *   - AppShell.jsx     (la puerta de activar en vez de NoAccess)
 *   - Config.jsx       (panel para prender y apagar)
 *   - DataContext.jsx  (compuerta del stock)
 */

/** Los cinco módulos, en el orden en que se ofrecen. */
export const MODULOS = [
  {
    id: 'ventas',
    label: 'Ventas',
    fa: 'fa-file-invoice-dollar',
    tone: 'var(--feria-naranja)',
    // La frase del usuario, no el nombre de la feature.
    pregunta: 'Armar pedidos y cobrar',
    desc: 'Pedidos, presupuestos en PDF y el seguimiento del cobro.',
    pantallas: ['Nuevo pedido'],
    rutas: ['/pedido', '/presupuesto'],
  },
  {
    id: 'stock',
    label: 'Stock',
    fa: 'fa-cube',
    tone: 'var(--feria-verde)',
    pregunta: 'Saber qué tengo',
    desc: 'Productos con precios y stock, insumos, y el descuento automático al vender.',
    pantallas: ['Productos', 'Insumos'],
    rutas: ['/catalogo', '/insumos'],
  },
  {
    id: 'compras',
    label: 'Compras',
    fa: 'fa-cart-shopping',
    tone: 'var(--feria-azul)',
    pregunta: 'Saber a quién le compro y a cuánto',
    desc: 'Proveedores, compras cargadas y la ganancia real contra el gasto.',
    pantallas: ['Proveedores', 'Compras'],
    rutas: ['/proveedores', '/compras'],
  },
  {
    id: 'entregas',
    label: 'Entregas',
    fa: 'fa-truck-fast',
    tone: 'var(--feria-magenta)',
    pregunta: 'Saber qué despaché',
    desc: 'Envíos, zonas con tarifas y los que están demorados.',
    pantallas: ['Logística'],
    rutas: ['/logistica'],
  },
  {
    id: 'seguimiento',
    label: 'Seguimiento',
    fa: 'fa-comment-dots',
    tone: 'var(--feria-ink, #2A2118)',
    pregunta: 'No perder el contacto',
    desc: 'Plantillas de WhatsApp y envío por tanda. Los botones de WhatsApp en cada pedido andan igual sin esto.',
    pantallas: ['Mensajes WA'],
    rutas: ['/mensajes'],
  },
]

export const MODULO_IDS = MODULOS.map(m => m.id)

/** Mapa id → módulo, para no recorrer el array en cada render. */
const BY_ID = new Map(MODULOS.map(m => [m.id, m]))
export const getModulo = (id) => BY_ID.get(id) || null

/**
 * A qué módulo pertenece una ruta. `null` = base (siempre accesible).
 * Compara por prefijo para que /pedido/42 caiga en el mismo módulo que /pedido.
 */
export function moduloDeRuta(path) {
  if (!path) return null
  const p = String(path).split('?')[0]
  for (const m of MODULOS) {
    for (const r of m.rutas) {
      if (p === r || p.startsWith(r + '/')) return m.id
    }
  }
  return null
}

/**
 * Los módulos activos de un workspace.
 * Si `cfg.modulos` no es un array, están todos: es el caso de todos los
 * workspaces creados antes de que esto existiera, y no se les saca nada.
 */
export function modulosActivos(cfg) {
  const guardados = cfg?.modulos
  if (!Array.isArray(guardados)) return new Set(MODULO_IDS)
  // Filtra ids que ya no existan (un módulo renombrado no deja basura).
  return new Set(guardados.filter(id => BY_ID.has(id)))
}

/** ¿Está activo este módulo? La base (id vacío o desconocido) siempre sí. */
export function moduloActivo(cfg, id) {
  if (!id) return true
  if (!BY_ID.has(id)) return true
  return modulosActivos(cfg).has(id)
}

/** ¿Es accesible esta ruta con la configuración actual? */
export function rutaActiva(cfg, path) {
  return moduloActivo(cfg, moduloDeRuta(path))
}

/**
 * Orden sugerido para la pregunta del onboarding.
 *
 * El rubro y el tipo de venta NO deciden: un mayorista de indumentaria despacha
 * y un almacén minorista no. Lo único que hacen es poner primero lo que más
 * probablemente necesite, y marcar uno como sugerido. El usuario elige.
 */
export function ordenSugerido(rubro, tipoVenta) {
  const peso = { ventas: 100, stock: 90, compras: 50, entregas: 20, seguimiento: 10 }
  // Un almacén vive de reponer: la pregunta de todos los días es a cuánto
  // compró, no cuánto tiene. Es el único rubro donde Compras le gana a Stock.
  if (rubro === 'almacen') peso.compras = 95
  else if (rubro === 'tecnologia') peso.compras = 80
  // Vender a otros comercios casi siempre significa despachar.
  if (tipoVenta === 'mayorista' || tipoVenta === 'ambos') peso.entregas = 85
  return [...MODULOS].sort((a, b) => peso[b.id] - peso[a.id])
}

/** El módulo que se marca por default en la pregunta del onboarding. */
export function moduloSugerido(rubro, tipoVenta) {
  return ordenSugerido(rubro, tipoVenta)[0]?.id || 'ventas'
}

/**
 * La pregunta del onboarding: con qué arranca, además de pedidos y cobros.
 *
 * Ventas queda afuera de la elección a propósito. En los doce casos de rubro por
 * tipo de venta daba encendido, y cargar un pedido es cómo ANMA se prueba en la
 * primera sesión: ofrecerlo como opción es ofrecer apagar la columna. Se puede
 * apagar igual más tarde desde Configuración, que es donde esa decisión se toma
 * a conciencia y no de apuro.
 *
 * Es ELECCIÓN ÚNICA. Cinco casillas para tildar reproducen el problema que
 * venimos a resolver: la primera pantalla vuelve a pedir que entiendas todo
 * junto. Una sola decisión de tres segundos, y el resto son puertas.
 */
export function opcionesFoco(rubro, tipoVenta) {
  return ordenSugerido(rubro, tipoVenta).filter(m => m.id !== 'ventas')
}

/** Cuál viene marcado. `null` si todavía no eligió rubro. */
export function focoSugerido(rubro, tipoVenta) {
  if (!rubro) return null
  return opcionesFoco(rubro, tipoVenta)[0]?.id || 'stock'
}

/** Lo que se guarda en `cfg.modulos` a partir del foco elegido. */
export function modulosDesdeFoco(foco) {
  // 'solo-ventas' es una opción explícita: arranca con lo mínimo.
  if (!foco || foco === 'solo-ventas') return normalizarModulos(['ventas'])
  return normalizarModulos(['ventas', foco])
}

/**
 * Normaliza lo que se va a guardar en `cfg.modulos`.
 * Siempre devuelve un array (nunca undefined), así queda explícito que el
 * usuario ya eligió y no se cae al default de "todos activos".
 */
export function normalizarModulos(ids) {
  const limpios = (Array.isArray(ids) ? ids : []).filter(id => BY_ID.has(id))
  // Sin ningún módulo la app es solo el Dashboard y Clientes: es un estado
  // válido (alguien que solo quiere su agenda de clientes), pero el orden se
  // mantiene canónico para que la sidebar no baile.
  return MODULO_IDS.filter(id => limpios.includes(id))
}
