/**
 * test-modulos.mjs — Asserts del reparto en central + 3 mini apps.
 *
 *   npm run test:modulos
 *
 * No hay runner de tests en el proyecto, y meter uno para un archivo seria
 * de mas. Esto corre con node solo, sale con codigo 1 si algo falla, y lo
 * importante que cuida es la cobertura: si alguien agrega una pantalla y se
 * olvida de repartirla, el assert de rutas lo canta.
 */
import {
  CENTRAL, MODULOS, MODULO_IDS, TODO,
  moduloDeRuta, modulosActivos, moduloActivo, rutaActiva,
  ordenSugerido, focoSugerido, modulosDesdeFoco, normalizarModulos,
  rutasSinRepartir,
} from '../src/lib/modulos.js'

const res = []
const eq = (nombre, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  res.push({ ok, nombre, got, want })
}

/* ── Cobertura: las rutas reales de AppShell.jsx ──
   /ventas redirige a /, /admin es del admin global y * es NotFound: esas tres
   no se reparten a proposito. El resto tiene que caer en la central o en una
   mini app, y en una sola. */
const RUTAS_APP = [
  '/', '/pedido', '/pedido/7', '/presupuesto', '/presupuesto/7', '/clientes',
  '/catalogo', '/insumos', '/proveedores', '/compras', '/logistica',
  '/mensajes', '/config', '/importador', '/mi-cuenta', '/guia',
]
eq('ninguna ruta queda sin repartir', rutasSinRepartir(RUTAS_APP), [])
eq('son 3 mini apps', MODULO_IDS, ['stock', 'compras', 'entregas'])
eq('la central mas las 3', TODO.length, 4)
eq('ninguna ruta cae en dos mini apps', (() => {
  const vistas = new Set()
  const dobles = []
  for (const m of MODULOS) for (const r of m.rutas) {
    if (vistas.has(r)) dobles.push(r)
    vistas.add(r)
  }
  for (const r of CENTRAL.rutas) if (vistas.has(r)) dobles.push(r)
  return dobles
})(), [])

/* ── Compatibilidad: nadie pierde pantallas al deployar ── */
eq('cfg vacio = las 3 activas', [...modulosActivos({})], MODULO_IDS)
eq('cfg null = las 3 activas', [...modulosActivos(null)], MODULO_IDS)
eq('un reparto viejo con ventas se limpia', [...modulosActivos({ modulos: ['ventas', 'stock'] })], ['stock'])
eq('ids inventados se filtran', [...modulosActivos({ modulos: ['inventado'] })], [])

/* ── Las 3 apagadas: la central queda entera ── */
const soloCentral = { modulos: [] }
for (const p of CENTRAL.rutas) eq(`solo central: ${p} abierta`, rutaActiva(soloCentral, p), true)
for (const p of ['/catalogo', '/insumos', '/proveedores', '/compras', '/logistica']) {
  eq(`solo central: ${p} cerrada`, rutaActiva(soloCentral, p), false)
}
eq('solo central: /pedido/42 abierta (prefijo)', rutaActiva(soloCentral, '/pedido/42'), true)

/* ── Una sola prendida ── */
const st = { modulos: ['stock'] }
eq('stock: /catalogo', rutaActiva(st, '/catalogo'), true)
eq('stock: /insumos', rutaActiva(st, '/insumos'), true)
eq('stock: /compras cerrada', rutaActiva(st, '/compras'), false)
eq('stock: /logistica cerrada', rutaActiva(st, '/logistica'), false)
const sg = { modulos: ['entregas'] }
eq('entregas abre /logistica', rutaActiva(sg, '/logistica'), true)
/* Mensajes WA es de la central: la biblioteca tiene 62 plantillas y 54 son de
   captar, presupuestar, cobrar y post-venta. Un comercio que no despacha manda
   mensajes igual, asi que apagar Seguimiento no puede quitarsela. */
eq('mensajes NO depende de entregas', moduloDeRuta('/mensajes'), null)
eq('mensajes abierto con todo apagado', rutaActiva({ modulos: [] }, '/mensajes'), true)
eq('logistica cerrada con todo apagado', rutaActiva({ modulos: [] }, '/logistica'), false)

/* ── La sugerencia del onboarding ──
   Se mueve en dos casos y nada mas. Un almacen mayorista ordena
   compras > stock > entregas: compras pesa 95 y stock 90. */
eq('almacen sugiere compras', focoSugerido('almacen', 'minorista'), 'compras')
eq('indumentaria sugiere stock', focoSugerido('indumentaria', 'minorista'), 'stock')
eq('tecnologia sugiere stock', focoSugerido('tecnologia', 'minorista'), 'stock')
eq('decoracion sugiere stock', focoSugerido('decoracion', 'minorista'), 'stock')
eq('sin rubro no sugiere nada', focoSugerido('', 'minorista'), null)
eq('mayorista sube entregas', ordenSugerido('indumentaria', 'mayorista').map(m => m.id), ['stock', 'entregas', 'compras'])
eq('minorista', ordenSugerido('indumentaria', 'minorista').map(m => m.id), ['stock', 'compras', 'entregas'])
eq('almacen mayorista', ordenSugerido('almacen', 'mayorista').map(m => m.id), ['compras', 'stock', 'entregas'])
eq('siempre 3 opciones', ordenSugerido('almacen', 'ambos').length, 3)

/* ── Lo que se guarda ── */
eq('foco stock', modulosDesdeFoco('stock'), ['stock'])
eq('foco entregas', modulosDesdeFoco('entregas'), ['entregas'])
eq('solo-central guarda vacio', modulosDesdeFoco('solo-central'), [])
eq('foco vacio guarda vacio', modulosDesdeFoco(''), [])
eq('foco inventado guarda vacio', modulosDesdeFoco('inventado'), [])
eq('normalizar ordena canonico', normalizarModulos(['entregas', 'stock']), ['stock', 'entregas'])

/* ── La compuerta del stock (DataContext la usa asi) ── */
eq('gate: default prendido', moduloActivo({}, 'stock'), true)
eq('gate: apagado explicito', moduloActivo({ modulos: ['compras'] }, 'stock'), false)
eq('gate: la central nunca se apaga', moduloActivo({ modulos: [] }, moduloDeRuta('/pedido')), true)

/* ── Ids usados en el codigo ──
   Este assert nace de un bug real: al pasar de cinco modulos a tres, Config.jsx
   quedo con `activos.has('entregas')`, un id que ya no existia. No rompia el
   build ni tiraba error: la lista de modalidades de entrega simplemente no se
   dibujaba nunca. Un id mal escrito es siempre `false`, asi que falla callado.
   Por eso se chequea contra el fuente. */
const SRC = new URL('../src/', import.meta.url)
const idsValidos = new Set([...MODULO_IDS, 'central'])
const usos = []
const recorrer = async (dir) => {
  const { readdir, readFile } = await import('node:fs/promises')
  for (const ent of await readdir(dir, { withFileTypes: true })) {
    const hijo = new URL(ent.name + (ent.isDirectory() ? '/' : ''), dir)
    if (ent.isDirectory()) { await recorrer(hijo); continue }
    if (!/\.jsx?$/.test(ent.name)) continue
    if (hijo.pathname.endsWith('/lib/modulos.js')) continue
    const txt = await readFile(hijo, 'utf8')
    const re = /(?:activos\.has|moduloActivo\s*\([^,]+,|hasModulo)\s*\(?\s*'([a-z-]+)'/g
    let m
    while ((m = re.exec(txt))) usos.push({ archivo: ent.name, id: m[1] })
  }
}
await recorrer(SRC)
eq('todos los ids usados en el codigo existen',
  usos.filter(u => !idsValidos.has(u.id)).map(u => `${u.archivo}: '${u.id}'`), [])
eq('el chequeo encontro usos reales', usos.length > 0, true)

/* ── Migracion de ids ──
   Renombrar una mini app no puede apagarla sin avisar: sin ALIAS, un cfg
   guardado como ['seguimiento'] habria quedado vacio de un deploy para el
   otro, en silencio. Es migracion de lectura, asi que tiene que funcionar
   tanto al leer como al guardar. */
eq('cfg viejo: seguimiento se lee como entregas',
  [...modulosActivos({ modulos: ['seguimiento'] })], ['entregas'])
eq('cfg viejo: /logistica sigue abierta',
  rutaActiva({ modulos: ['seguimiento'] }, '/logistica'), true)
eq('cfg viejo mezclado se traduce y limpia',
  [...modulosActivos({ modulos: ['ventas', 'seguimiento', 'stock'] })].sort(), ['entregas', 'stock'])
eq('guardar tambien traduce', normalizarModulos(['seguimiento']), ['entregas'])
eq('traducir dos veces da lo mismo (idempotente)',
  normalizarModulos(normalizarModulos(['seguimiento'])), ['entregas'])
eq('un id que nunca existio se sigue descartando',
  normalizarModulos(['no-existe']), [])

const fallas = res.filter(r => !r.ok)
for (const r of fallas) {
  console.error(`FALLA  ${r.nombre}\n   esperaba: ${JSON.stringify(r.want)}\n   dio:      ${JSON.stringify(r.got)}`)
}
console.log(`${res.length - fallas.length}/${res.length} asserts OK`)
process.exit(fallas.length ? 1 : 0)
