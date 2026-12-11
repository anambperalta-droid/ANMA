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
eq('son 3 mini apps', MODULO_IDS, ['stock', 'compras', 'seguimiento'])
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
for (const p of ['/catalogo', '/insumos', '/proveedores', '/compras', '/logistica', '/mensajes']) {
  eq(`solo central: ${p} cerrada`, rutaActiva(soloCentral, p), false)
}
eq('solo central: /pedido/42 abierta (prefijo)', rutaActiva(soloCentral, '/pedido/42'), true)

/* ── Una sola prendida ── */
const st = { modulos: ['stock'] }
eq('stock: /catalogo', rutaActiva(st, '/catalogo'), true)
eq('stock: /insumos', rutaActiva(st, '/insumos'), true)
eq('stock: /compras cerrada', rutaActiva(st, '/compras'), false)
eq('stock: /logistica cerrada', rutaActiva(st, '/logistica'), false)
const sg = { modulos: ['seguimiento'] }
eq('seguimiento junta /logistica', rutaActiva(sg, '/logistica'), true)
eq('seguimiento junta /mensajes', rutaActiva(sg, '/mensajes'), true)

/* ── La sugerencia del onboarding ──
   Se mueve en dos casos y nada mas. Un almacen mayorista ordena
   compras > stock > seguimiento: compras pesa 95 y stock 90. */
eq('almacen sugiere compras', focoSugerido('almacen', 'minorista'), 'compras')
eq('indumentaria sugiere stock', focoSugerido('indumentaria', 'minorista'), 'stock')
eq('tecnologia sugiere stock', focoSugerido('tecnologia', 'minorista'), 'stock')
eq('decoracion sugiere stock', focoSugerido('decoracion', 'minorista'), 'stock')
eq('sin rubro no sugiere nada', focoSugerido('', 'minorista'), null)
eq('mayorista sube seguimiento', ordenSugerido('indumentaria', 'mayorista').map(m => m.id), ['stock', 'seguimiento', 'compras'])
eq('minorista', ordenSugerido('indumentaria', 'minorista').map(m => m.id), ['stock', 'compras', 'seguimiento'])
eq('almacen mayorista', ordenSugerido('almacen', 'mayorista').map(m => m.id), ['compras', 'stock', 'seguimiento'])
eq('siempre 3 opciones', ordenSugerido('almacen', 'ambos').length, 3)

/* ── Lo que se guarda ── */
eq('foco stock', modulosDesdeFoco('stock'), ['stock'])
eq('foco seguimiento', modulosDesdeFoco('seguimiento'), ['seguimiento'])
eq('solo-central guarda vacio', modulosDesdeFoco('solo-central'), [])
eq('foco vacio guarda vacio', modulosDesdeFoco(''), [])
eq('foco inventado guarda vacio', modulosDesdeFoco('inventado'), [])
eq('normalizar ordena canonico', normalizarModulos(['seguimiento', 'stock']), ['stock', 'seguimiento'])

/* ── La compuerta del stock (DataContext la usa asi) ── */
eq('gate: default prendido', moduloActivo({}, 'stock'), true)
eq('gate: apagado explicito', moduloActivo({ modulos: ['compras'] }, 'stock'), false)
eq('gate: la central nunca se apaga', moduloActivo({ modulos: [] }, moduloDeRuta('/pedido')), true)

const fallas = res.filter(r => !r.ok)
for (const r of fallas) {
  console.error(`FALLA  ${r.nombre}\n   esperaba: ${JSON.stringify(r.want)}\n   dio:      ${JSON.stringify(r.got)}`)
}
console.log(`${res.length - fallas.length}/${res.length} asserts OK`)
process.exit(fallas.length ? 1 : 0)
