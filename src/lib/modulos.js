/**
 * modulos.js — ANMA Hub desglosado en una central y tres mini apps
 *
 * Acá se juntan los dos ejes que venían separados:
 *
 *   - Eje NECESIDAD (qué usás): la central viene siempre, las tres mini apps se
 *     prenden y apagan. Un comercio que solo quiere controlar stock no ve
 *     Compras ni Entregas el primer día.
 *   - Eje PRECIO (cuánto pagás): hoy hay un solo precio, así que ninguna mini
 *     app se cobra aparte. El campo `tier` queda escrito para cuando exista, y
 *     el reparto no se rehace: es el mismo corte que proponía el árbol de tiers
 *     de octubre, dicho en términos de necesidad en lugar de plata.
 *
 * El reparto cubre las 16 rutas de la app. Ninguna sección queda afuera:
 * lo que no es mini app es central, y la central no se apaga.
 *
 * Reglas que este archivo sostiene:
 *   - Compatibilidad: si `cfg.modulos` no existe (todos los workspaces de hoy),
 *     las tres mini apps están activas. Nadie pierde pantallas por deployar.
 *   - Una mini app apagada no lleva candado: no hay nada que comprar. Lleva
 *     puerta, y los datos que hubiera quedan intactos.
 *
 * Fuente de verdad usada por:
 *   - Sidebar.jsx      (qué entradas se dibujan)
 *   - AppShell.jsx     (la puerta de activar, y la hoja "Más opciones")
 *   - BottomNav.jsx    (las pestañas de mobile)
 *   - CommandPalette   (qué se ofrece al buscar)
 *   - Config.jsx       (panel para prender y apagar)
 *   - Onboarding.jsx   (con cuál arranca)
 *   - Importador.jsx   (qué entidades se pueden importar)
 *   - DataContext.jsx  (la compuerta del stock)
 */

/**
 * La central. No es un módulo: no tiene toggle y no se apaga.
 *
 * Es lo que en el árbol de tiers de octubre era el nivel de arranque, "salgo
 * del cuaderno": vender, cobrar y tener la agenda de clientes. Sin esto ANMA no
 * es nada, y cargar un pedido es cómo se prueba en la primera sesión.
 */
export const CENTRAL = {
  id: 'central',
  label: 'Central',
  fa: 'fa-file-invoice-dollar',
  tone: 'var(--feria-naranja)',
  pregunta: 'Vender, cobrar y tener la agenda de clientes',
  desc: 'Pedidos y presupuestos en PDF, el seguimiento del cobro, los clientes, las plantillas de WhatsApp y el Dashboard con la plata del mes.',
  pantallas: ['Dashboard', 'Nuevo pedido', 'Clientes', 'Mensajes WA', 'Importador', 'Configuración', 'Guía de uso'],
  rutas: [
    '/', '/pedido', '/presupuesto', '/clientes', '/mensajes',
    '/importador', '/config', '/guia', '/mi-cuenta',
  ],
}

/*  Mensajes WA es de la central, no de Seguimiento, aunque la pantalla hable
    de WhatsApp igual que Logística. La biblioteca tiene 62 plantillas en cinco
    etapas — Captación 12, Presupuestos 14, Pagos 20, Logística 8, Post-Venta
    8 — así que 54 de 62 no tienen nada que ver con despachar. Cobrar es de la
    central, y un comercio sin envíos manda mensajes igual. La solapa de
    Logística adentro de esa pantalla sí se esconde si la mini app está apagada.  */

/**
 * Las tres mini apps, en el orden en que se ofrecen.
 *
 * `tier` no se usa todavía: es el campo dormido del eje precio. Si algún día
 * hay niveles, se lee de acá y el reparto de pantallas no cambia.
 */
export const MODULOS = [
  {
    id: 'stock',
    label: 'Stock',
    fa: 'fa-cube',
    tone: 'var(--feria-verde)',
    pregunta: 'Saber qué tengo',
    desc: 'Productos con precios y stock, insumos, y el descuento automático de unidades al vender.',
    pantallas: ['Productos', 'Insumos'],
    rutas: ['/catalogo', '/insumos'],
    tier: 'inter',
  },
  {
    id: 'compras',
    label: 'Compras',
    fa: 'fa-cart-shopping',
    tone: 'var(--feria-azul)',
    pregunta: 'Saber a cuánto compro y si gano',
    desc: 'Proveedores, compras cargadas por mes, y la ganancia real contra el gasto en el Dashboard.',
    pantallas: ['Proveedores', 'Compras'],
    rutas: ['/proveedores', '/compras'],
    tier: 'inter',
  },
  {
    id: 'entregas',
    label: 'Entregas',
    fa: 'fa-truck-fast',
    tone: 'var(--feria-magenta)',
    pregunta: 'Saber dónde está lo que vendiste',
    desc: 'Envíos con zonas y tarifas, qué salió y qué está demorado. Para el que despacha; si el cliente se lleva la bolsa, sobra.',
    pantallas: ['Logística'],
    rutas: ['/logistica'],
    tier: 'premium',
  },
]

export const MODULO_IDS = MODULOS.map(m => m.id)

/**
 * Migración de ids viejos → id actual.
 *
 * Renombrar una mini app no puede apagarla sin avisar. `modulosActivos()`
 * descarta los ids que no conoce, así que sin esto un `cfg.modulos` guardado
 * como ['seguimiento'] habría quedado vacío y el comercio habría perdido
 * Logística de un deploy para el otro, en silencio.
 *
 * Es migración de LECTURA: no reescribe nada guardado, traduce al leer. Es
 * idempotente y no hay momento en que los datos queden a medio migrar. Lo
 * guardado se pone al día solo la próxima vez que el usuario toque un toggle,
 * porque ahí pasa por normalizarModulos().
 *
 * No se borra una entrada de acá aunque parezca vieja: alcanza con un
 * workspace que no abrió la app desde entonces para que haga falta.
 */
const ALIAS = {
  seguimiento: 'entregas',  // 11/12/2026 — quedó con Logística sola y "Entregas" es como se dice
}

/** Traduce un id guardado al vigente. Un id desconocido vuelve tal cual. */
export const migrarId = (id) => ALIAS[id] || id

/** La central más las tres mini apps, para las vistas que muestran el reparto. */
export const TODO = [CENTRAL, ...MODULOS]

/** Mapa id → mini app, para no recorrer el array en cada render. */
const BY_ID = new Map(MODULOS.map(m => [m.id, m]))
export const getModulo = (id) => BY_ID.get(id) || null

/**
 * A qué mini app pertenece una ruta. `null` = central (siempre accesible).
 * Compara por prefijo para que /pedido/42 caiga donde /pedido.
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
 * Las mini apps activas de un workspace.
 * Si `cfg.modulos` no es un array están las tres: es el caso de todos los
 * workspaces creados antes de que esto existiera, y no se les saca nada.
 * Un id renombrado se traduce con ALIAS, así que nadie pierde una mini app por
 * un rename. Los que ya no existen ni se renombraron se filtran, así un reparto
 * viejo guardado (por ejemplo con 'ventas', que ahora es central) no deja
 * basura.
 */
export function modulosActivos(cfg) {
  const guardados = cfg?.modulos
  if (!Array.isArray(guardados)) return new Set(MODULO_IDS)
  return new Set(guardados.map(migrarId).filter(id => BY_ID.has(id)))
}

/** ¿Está activa esta mini app? La central (id vacío o desconocido) siempre sí. */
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
 * Orden en que se ofrecen las tres mini apps.
 *
 * El rubro y el tipo de venta NO deciden: un mayorista de indumentaria despacha
 * y un almacén minorista no. Lo único que hacen es poner primero lo que más
 * probablemente necesite. Se mueve en dos casos y nada más, porque es lo que el
 * dato aguanta sostener:
 *   - almacén: su pregunta de todos los días es a cuánto compró, no cuánto
 *     tiene. Es el único rubro donde Compras le gana a Stock.
 *   - mayorista o ambos canales: vender a otros comercios casi siempre
 *     significa despachar, así que Entregas sube.
 */
export function ordenSugerido(rubro, tipoVenta) {
  const peso = { stock: 90, compras: 50, entregas: 20 }
  if (rubro === 'almacen') peso.compras = 95
  else if (rubro === 'tecnologia') peso.compras = 80
  if (tipoVenta === 'mayorista' || tipoVenta === 'ambos') peso.entregas = 85
  return [...MODULOS].sort((a, b) => peso[b.id] - peso[a.id])
}

/**
 * La pregunta del onboarding: con cuál arranca, además de la central.
 *
 * Es ELECCIÓN ÚNICA. Tres casillas para tildar reproducen el problema que
 * venimos a resolver: la primera pantalla vuelve a pedir que entiendas todo
 * junto. Una decisión de tres segundos, y las otras dos quedan como puertas.
 */
export const opcionesFoco = ordenSugerido

/** Cuál viene marcada. `null` si todavía no eligió rubro. */
export function focoSugerido(rubro, tipoVenta) {
  if (!rubro) return null
  return ordenSugerido(rubro, tipoVenta)[0]?.id || 'stock'
}

/** Lo que se guarda en `cfg.modulos` a partir del foco elegido. */
export function modulosDesdeFoco(foco) {
  // 'solo-central' es una opción explícita: arranca con lo mínimo.
  if (!foco || foco === 'solo-central') return []
  return normalizarModulos([foco])
}

/**
 * Normaliza lo que se va a guardar en `cfg.modulos`.
 * Siempre devuelve un array (nunca undefined), así queda explícito que el
 * usuario ya eligió y no se cae al default de "las tres activas". Un array
 * vacío es un estado válido: solo la central.
 */
export function normalizarModulos(ids) {
  const limpios = (Array.isArray(ids) ? ids : []).map(migrarId).filter(id => BY_ID.has(id))
  // Orden canónico, para que la sidebar no baile según cómo se guardó.
  return MODULO_IDS.filter(id => limpios.includes(id))
}

/**
 * Chequeo de cobertura: toda ruta de la app cae en la central o en una mini
 * app, y ninguna cae en las dos. Lo usa el assert de la suite; si alguien
 * agrega una pantalla y se olvida de repartirla, esto lo canta.
 */
export function rutasSinRepartir(rutasDeLaApp) {
  return (rutasDeLaApp || []).filter(p => {
    const enModulo = moduloDeRuta(p) !== null
    const enCentral = CENTRAL.rutas.some(r => p === r || p.startsWith(r + '/'))
    return !enModulo && !enCentral
  })
}
