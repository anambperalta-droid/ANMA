/**
 * test-permisos.mjs — El vocabulario de permisos no puede desincronizarse.
 *
 * Por que existe esto. En ANMA el dueno es 'owner' y `can()` le devuelve true
 * para cualquier cosa, sin mirar la lista. O sea que un permiso mal escrito
 * --'catalogo.vew' en vez de 'catalogo.view'-- no se nota nunca desde la
 * cuenta de Ana: le abre todo igual. Al empleado, en cambio, le cierra la
 * pantalla, porque OPERATOR_PERMS.has('catalogo.vew') da false.
 *
 * El que lo sufre no es el que puede arreglarlo, y no hay error en ningun
 * lado. Es el mismo modo de fallar que ya aparecio tres veces en el proyecto:
 * un identificador que deja de coincidir y algo desaparece en silencio.
 *
 * Asi que se chequea contra el fuente, en los dos sentidos:
 *   - Todo permiso que la app PIDE tiene que estar declarado, o figurar
 *     explicitamente como de solo-dueno. Esto es lo que caza el typo.
 *   - Todo permiso DECLARADO para el operador tiene que pedirse en algun
 *     lado, o figurar como declarado-sin-uso con su motivo escrito. Esto
 *     evita que la lista prometa un control que nadie aplica.
 *
 * Corre con `npm run test:permisos` y sale con codigo 1 si algo no cierra.
 */

import { readdir, readFile } from 'node:fs/promises'

const SRC = new URL('../src/', import.meta.url)
const AUTH = new URL('../src/context/AuthContext.jsx', import.meta.url)

/* ── Permisos que la app pide pero NO son del operador, a proposito ── */
const SOLO_DUENO = {
  'config.access': 'Configuracion e Importador: tocan precios, datos fiscales y el alta masiva. El empleado opera, no configura el negocio.',
}

/* ── Declarados, y abiertos para el operador a proposito ──
   Un permiso aca NO restringe nada: la accion esta abierta porque ningun
   `can()` la pregunta. No es un olvido.

   Se auditaron los ocho el 11/12/2026 y Ana decidio DEJARLOS ABIERTOS,
   cobros y estados de pedido incluidos. El criterio: el empleado necesita
   operar el dia sin pedir permiso, y el negocio es chico — quien carga el
   pedido es quien lo cobra. Restringir le agregaria friccion a un trabajo
   que hoy funciona.

   O sea que la lista de roles describe un vocabulario, no un control. Si
   alguna vez se decide gatear uno: se agrega el `can()` donde corresponda y
   se saca de aca. El assert obliga a que las dos cosas pasen juntas. */
const DECLARADOS_SIN_USO = {
  'pedido.view': 'La pantalla se cubre con pedido.create y pedido.edit.',
  'pedido.status': 'Cambiar el estado del pedido: ABIERTO por decision de Ana (11/12/2026).',
  'pedido.payment': 'Registrar un cobro: ABIERTO por decision de Ana (11/12/2026).',
  'cliente.create': 'Alta de cliente: abierta, se cubre con cliente.view.',
  'cliente.edit': 'Edicion de cliente: abierta, se cubre con cliente.view.',
  'logistica.edit': 'Editar un envio: abierto, se cubre con logistica.view.',
  'mensajes.send': 'Mandar por WhatsApp: abierto, abre wa.me y no toca datos.',
  'historial.view': 'El Dashboard se cubre con dashboard.view.',
}

/* ── Leer OPERATOR_PERMS del fuente, no de una copia ── */
const auth = await readFile(AUTH, 'utf8')
const bloque = auth.match(/OPERATOR_PERMS\s*=\s*new Set\(\[([\s\S]*?)\]\)/)
if (!bloque) {
  console.error('No pude leer OPERATOR_PERMS de AuthContext.jsx. Si cambio de forma, actualizar este script.')
  process.exit(1)
}
const declarados = new Set([...bloque[1].matchAll(/'([^']+)'/g)].map(m => m[1]))

/* ── Juntar todo permiso que la app pide ── */
const PATRONES = [
  /\bcan\(\s*'([a-z]+\.[a-z]+)'/g,            // can('x.y')
  /\bperm\s*:\s*'([a-z]+\.[a-z]+)'/g,          // perm: 'x.y'
  /\bperm\s*=\s*"([a-z]+\.[a-z]+)"/g,          // perm="x.y"
  /\bperm\s*=\s*\{\s*'([a-z]+\.[a-z]+)'\s*\}/g, // perm={'x.y'}
]
const pedidos = new Map()
async function recorrer(dir) {
  for (const ent of await readdir(dir, { withFileTypes: true })) {
    const hijo = new URL(ent.name + (ent.isDirectory() ? '/' : ''), dir)
    if (ent.isDirectory()) { await recorrer(hijo); continue }
    if (!/\.jsx?$/.test(ent.name)) continue
    if (hijo.pathname.endsWith('/context/AuthContext.jsx')) continue  // ahi se declaran, no se piden
    const txt = await readFile(hijo, 'utf8')
    for (const re of PATRONES) {
      for (const m of txt.matchAll(re)) {
        if (!pedidos.has(m[1])) pedidos.set(m[1], new Set())
        pedidos.get(m[1]).add(ent.name)
      }
    }
  }
}
await recorrer(SRC)

/* ── Asserts ── */
const res = []
const eq = (nombre, real, esperado) => {
  const ok = JSON.stringify(real) === JSON.stringify(esperado)
  res.push({ nombre, ok, real, esperado })
}

const pedidosNoDeclarados = [...pedidos.keys()]
  .filter(p => !declarados.has(p) && !SOLO_DUENO[p])
  .sort()
  .map(p => `${p} (en ${[...pedidos.get(p)].join(', ')})`)
eq('todo permiso que la app pide esta declarado o es de solo-dueno', pedidosNoDeclarados, [])

const declaradosHuerfanos = [...declarados]
  .filter(p => !pedidos.has(p) && !DECLARADOS_SIN_USO[p])
  .sort()
eq('todo permiso del operador se pide en algun lado o tiene motivo escrito', declaradosHuerfanos, [])

const motivosDeMas = Object.keys(DECLARADOS_SIN_USO)
  .filter(p => pedidos.has(p) || !declarados.has(p))
  .sort()
eq('no quedan motivos escritos para permisos que ya se usan o no existen', motivosDeMas, [])

const duenoDeMas = Object.keys(SOLO_DUENO).filter(p => !pedidos.has(p)).sort()
eq('no quedan excepciones de solo-dueno sin uso', duenoDeMas, [])

eq('el operador tiene permisos declarados', declarados.size > 0, true)
eq('se encontraron permisos pedidos en el codigo', pedidos.size > 0, true)

/* ── Salida ── */
const fallas = res.filter(r => !r.ok)
for (const f of fallas) {
  console.error(`FALLA: ${f.nombre}`)
  console.error(`  esperado: ${JSON.stringify(f.esperado)}`)
  console.error(`  real:     ${JSON.stringify(f.real)}`)
}
console.log(`\nDeclarados para el operador: ${declarados.size} · pedidos por la app: ${pedidos.size}`)
console.log(`De los declarados, ${Object.keys(DECLARADOS_SIN_USO).length} no gatean nada todavia (ver DECLARADOS_SIN_USO).`)
console.log(`${res.length - fallas.length}/${res.length} asserts OK`)
if (fallas.length) process.exit(1)
