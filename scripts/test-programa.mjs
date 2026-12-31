/**
 * test-programa.mjs — El link de invitacion tiene que dar 30 dias siempre.
 *
 * Por que existe esto. En "Fundadores" el canal de adquisicion dejo de ser
 * un dato de marketing: es lo que la persona RECIBE. Si `?p=primeros` no se
 * captura, el invitado entra con 7 dias en vez de 30 y no hay ningun error en
 * ningun lado — ni en la consola, ni en el panel, ni en el mail. Se nota tres
 * semanas despues, cuando se le corta la prueba a alguien a quien se le
 * prometio un mes.
 *
 * Son los dos modos de fallar que este proyecto ya conoce:
 *   - un identificador que deja de coincidir entre dos archivos
 *   - un dato que un lector borra antes de que el otro lo lea
 *
 * Corre con `npm run test:programa` y sale con codigo 1 si algo no cierra.
 */

import { readFile } from 'node:fs/promises'

const res = []
const ok = (nombre, real, esperado) => {
  const pasa = JSON.stringify(real) === JSON.stringify(esperado)
  res.push({ nombre, ok: pasa, real, esperado })
}

/* ── Un navegador de mentira, lo justo para los modulos reales ── */
function navegarA(href, referrer = '') {
  const store = (m = new Map()) => ({
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    _m: m,
  })
  globalThis.window = { location: { href } }
  globalThis.document = { referrer }
  globalThis.sessionStorage = globalThis.sessionStorage?._m
    ? globalThis.sessionStorage : store()
  globalThis.localStorage = globalThis.localStorage?._m
    ? globalThis.localStorage : store()
}
const limpiarStorage = () => {
  globalThis.sessionStorage = undefined
  globalThis.localStorage = undefined
}

limpiarStorage()
navegarA('https://anmahub.com/app/registro')
const acq = await import('../src/lib/acquisitionTracking.js')
const trial = await import('../src/lib/trial.js')

/* ── 1. El beneficio le gana al first touch ──────────────────────────────
   El caso real: la persona recibe la invitacion, pero antes de abrirla mira
   anmahub.com en la misma pestana. Ahi queda guardado 'directo'. Si eso
   gana, el link de invitacion no sirve para nada. */
limpiarStorage()
navegarA('https://anmahub.com/')
acq.captureAcquisitionFromUrl()
ok('visita normal primero → directo',
   acq.getAcquisitionData().acquisition_channel, 'directo')

navegarA('https://anmahub.com/app/registro?p=primeros')
ok('la invitacion pisa al first touch',
   acq.captureAcquisitionFromUrl().acquisition_channel, 'programa')

navegarA('https://anmahub.com/app/registro')
ok('y queda pegada para el signUp',
   acq.getAcquisitionData().acquisition_channel, 'programa')

/* ── 2. Pero solo el programa pisa: el resto sigue siendo first touch ── */
limpiarStorage()
navegarA('https://anmahub.com/?utm_source=instagram')
acq.captureAcquisitionFromUrl()
navegarA('https://anmahub.com/app/registro?utm_source=google')
ok('otro canal NO pisa al first touch',
   acq.captureAcquisitionFromUrl().acquisition_channel, 'instagram')

/* ── 3. Las tres formas de escribir la invitacion ───────────────────── */
for (const [query, comoSeLlama] of [
  ['?p=primeros', 'el link corto'],
  ['?utm_source=primeros', 'utm_source'],
  ['?utm_medium=programa', 'utm_medium'],
]) {
  limpiarStorage()
  navegarA('https://anmahub.com/app/registro' + query)
  ok(`${comoSeLlama} → programa`,
     acq.captureAcquisitionFromUrl().acquisition_channel, 'programa')
}

/* ── 4. Dos lectores, un solo borrado ────────────────────────────────────
   AuthContext y Bienvenida leen la misma marca en la misma carga. Si leer
   borrara, el segundo se quedaria sin nada. */
limpiarStorage()
navegarA('https://anmahub.com/app/registro?p=primeros')
acq.captureAcquisitionFromUrl()
acq.persistAcquisitionAcrossOAuth()
ok('el primero que lee la encuentra',
   acq.peekAcquisitionAfterOAuth()?.acquisition_channel, 'programa')
ok('el segundo tambien (leer no borra)',
   acq.peekAcquisitionAfterOAuth()?.acquisition_channel, 'programa')
acq.forgetAcquisitionAfterOAuth()
ok('recien despues de olvidarla, no esta',
   acq.peekAcquisitionAfterOAuth(), null)

/* ── 5. Los dias que le tocan a cada uno ─────────────────────────────── */
ok('programa → 30 dias', trial.trialDaysForChannel('programa'), 30)
ok('cualquier otro → 7',  trial.trialDaysForChannel('instagram'), 7)
ok('sin canal → 7',       trial.trialDaysForChannel(null), 7)
ok('metadata vacia → 7',  trial.trialDaysOf({}), 7)
ok('metadata con 30 → 30', trial.trialDaysOf({ trial_days: 30 }), 30)
ok('metadata con basura → 7', trial.trialDaysOf({ trial_days: 'treinta' }), 7)

/* ── 6. La cuenta de los 30 dias, con el reloj corrido ───────────────── */
const haceDias = (n) => new Date(Date.now() - n * 86_400_000).toISOString()
const estado = (dias, edad) =>
  trial.getTrialStatus({ user_metadata: { trial_started_at: haceDias(edad), trial_days: dias } })

ok('dia 10 de 30: sigue adentro', estado(30, 10).active, true)
ok('dia 10 de 30: le quedan 20',  estado(30, 10).daysLeft, 20)
ok('dia 10 de 30: el total es 30', estado(30, 10).totalDays, 30)
ok('dia 29 de 30: todavia adentro', estado(30, 29).active, true)
ok('dia 30 de 30: se termino',    estado(30, 30).expired, true)
ok('las cuentas viejas no cambian', estado(undefined, 3).daysLeft, 4)
ok('y su total sigue siendo 7',     estado(undefined, 3).totalDays, 7)

/* ── 7. Los dos lados del formulario tienen que decir lo mismo ───────────
   La pagina valida en el navegador y el endpoint valida de nuevo en el
   servidor. Si se separan, hay combinaciones que pasan de un lado y rebotan
   del otro, y la persona ve un error que no puede arreglar. */
const pagina   = await readFile(new URL('../public/lab.html', import.meta.url), 'utf8')
const endpoint = await readFile(new URL('../api/testing-signup.js', import.meta.url), 'utf8')

const rubrosPagina = [...pagina.matchAll(/<option value="([a-z]+)"/g)].map(m => m[1])
const rubrosApi = (endpoint.match(/const RUBROS = \[([^\]]+)\]/) || [, ''])[1]
  .split(',').map(s => s.trim().replace(/'/g, '')).filter(Boolean)
ok('los rubros del formulario y los del endpoint coinciden',
   [...rubrosPagina].sort(), [...rubrosApi].sort())

// La pagina paso de avisar de a un error por vez a marcarlos todos
// juntos, asi que la regla dice ahora ">= 13 ? '' : mensaje" en vez de
// "< 13) return fallar(mensaje)". Lo que se compara sigue siendo el
// numero, no la forma de escribirlo.
const largoPagina = (pagina.match(/length\s*>=\s*(\d+)\s*\?\s*''\s*:\s*'Revis[áa] el WhatsApp/) || [])[1]
const largoApi = (endpoint.match(/length < (\d+)\) \{\n\s*return res[\s\S]{0,80}WhatsApp/) || [])[1]
ok('los dos piden el mismo largo de telefono', largoPagina, largoApi)
ok('y ese largo es 549 + 10 digitos', largoPagina, '13')

/* ── 8. El vocabulario de la bandeja, en los tres lugares ────────────────
   Los estados viven en el endpoint (que valida), en el panel (que los
   muestra) y en el comentario del SQL. Si se separan, el panel ofrece un
   estado que la API rechaza — y el error aparece recien al hacer clic. */
const apiPrimeros = await readFile(new URL('../api/primeros.js', import.meta.url), 'utf8')
const tab = await readFile(new URL('../src/components/pages/admin/ProgramaTab.jsx', import.meta.url), 'utf8')

const estadosApi = (apiPrimeros.match(/const ESTADOS = \[([^\]]+)\]/) || [, ''])[1]
  .split(',').map(s => s.trim().replace(/'/g, '')).filter(Boolean)
const estadosTab = [...tab.matchAll(/\{ id: '([a-z]+)'/g)].map(m => m[1])
ok('los estados del panel y los del endpoint coinciden',
   [...estadosTab].sort(), [...estadosApi].sort())

const rubrosTab = [...(tab.match(/const RUBROS = \{([\s\S]*?)\}/) || [, ''])[1]
  .matchAll(/^\s*([a-z]+):/gm)].map(m => m[1])
ok('y los rubros tambien', [...rubrosTab].sort(), [...rubrosApi].sort())

/* ── 9. Vercel Hobby no deja pasar de 12 funciones ───────────────────────
   Los archivos que empiezan con _ no cuentan: Vercel no los publica. */
const { readdir } = await import('node:fs/promises')
const enApi = await readdir(new URL('../api/', import.meta.url))
const funciones = enApi.filter(f => f.endsWith('.js') && !f.startsWith('_'))
ok(`las funciones entran en el plan (${funciones.length} de 12)`,
   funciones.length <= 12, true)

/* ── 10. La fusion que escribe en la cuenta de otro ──────────────────────
   Es la misma funcion que usa el Importador de la app y la que corre en el
   servidor cuando Ana le deja el catalogo cargado a alguien del programa. Si
   decidieran distinto que es "el mismo producto", un catalogo se duplica
   entero sin que nadie se entere. */
const { mergeEntidades, nameKeyDe } = await import('../src/lib/importMerge.js')

ok('clientes se comparan por empresa', nameKeyDe('clients'), 'company')
ok('el resto, por nombre', nameKeyDe('products'), 'name')

const tenia = [
  { id: 1, name: 'Caja Premium L', priceB2C: 1400, updatedAt: 10 },
  { id: 2, name: 'Moño satinado',  priceB2C: 300,  updatedAt: 10 },
]
const r1 = mergeEntidades(tenia, [
  { name: '  caja premium l ', priceB2C: 1600, _row: 1, _raw: 'x' },  // el mismo
  { name: 'Bolsa kraft',       priceB2C: 500,  _row: 2 },             // nuevo
  { name: '',                  _status: 'empty' },                    // vacia
], { nameKey: 'name', ts: 777, nextId: () => 99 })

ok('actualiza el que ya estaba', r1.actualizados, 1)
ok('agrega el nuevo',            r1.nuevos, 1)
ok('saltea la vacia',            r1.omitidos, 1)
ok('no borra nada',              r1.lista.length, 3)
ok('el que ya estaba conserva su id', r1.lista.find(x => x.name.toLowerCase().trim() === 'caja premium l').id, 1)
ok('y toma el precio nuevo',     r1.lista.find(x => x.id === 1).priceB2C, 1600)
ok('el nuevo recibe un id',      r1.lista.find(x => x.name === 'Bolsa kraft').id, 99)
ok('la metadata del parser no se guarda',
   Object.keys(r1.lista.find(x => x.id === 1)).filter(k => k.startsWith('_')), [])
ok('queda la marca de tiempo',   r1.lista.find(x => x.id === 1).updatedAt, 777)
ok('al que no se toco no se le mueve nada', r1.lista.find(x => x.id === 2).updatedAt, 10)

const r2 = mergeEntidades([], [{ name: 'Caja', supplierName: 'Packaging Express' }], {
  nameKey: 'name',
  supplierList: [{ id: 7, name: 'packaging express' }],
  ts: 1, nextId: () => 5,
})
ok('resuelve el proveedor por nombre', r2.lista[0].supplierId, 7)
ok('y no guarda el nombre suelto', r2.lista[0].supplierName, undefined)

ok('sin filas no cambia nada', mergeEntidades(tenia, []).lista.length, 2)
ok('una lista que no es lista no rompe', mergeEntidades(null, null).lista, [])

/* ── 11. Las entidades, en los tres lugares ────────────────────────────── */
const importador = await readFile(new URL('../src/components/pages/Importador.jsx', import.meta.url), 'utf8')
const clavesImportador = [...importador.matchAll(/^\s*key:\s*'([a-z]+)'/gm)].map(m => m[1])
const clavesTab = [...(tab.match(/const CARGABLES = \[([\s\S]*?)^\]/m) || [, ''])[1]
  .matchAll(/key: '([a-z]+)'/g)].map(m => m[1])
const clavesApi = (apiPrimeros.match(/const ENTIDADES = \[([^\]]+)\]/) || [, ''])[1]
  .split(',').map(s => s.trim().replace(/'/g, '')).filter(Boolean)
ok('el panel carga las mismas entidades que importa la app',
   [...clavesTab].sort(), [...clavesImportador].sort())
ok('y el endpoint acepta exactamente esas',
   [...clavesApi].sort(), [...clavesTab].sort())

/* ── 12. Un solo numero ──────────────────────────────────────────────────
   El chip de "sin contestar" en el panel y la lista de la pestana salen del
   mismo pedido (useProgramaInbox). Si la pestana volviera a pedir lo suyo,
   serian dos numeros que pueden no coincidir: el chip diciendo 3 y la lista
   mostrando 4. Estos asserts son estructurales — miran el codigo, no lo
   ejecutan — y estan para que ese camino no se reabra sin querer. */
const adminJsx = await readFile(new URL('../src/components/pages/Admin.jsx', import.meta.url), 'utf8')
const hook = await readFile(new URL('../src/lib/useProgramaInbox.js', import.meta.url), 'utf8')

ok('la pestana ya no pide la lista por su cuenta', /fetch\(\s*'\/api\/primeros'/.test(tab), false)
ok('ni abre su propia sesion',                     /from '\.\.\/\.\.\/\.\.\/lib\/supabase'/.test(tab), false)
ok('la recibe por props',                          /function ProgramaTab\(\{ inbox \}\)/.test(tab), true)
ok('y el panel se la pasa',                        /<ProgramaTab inbox=\{programa\} \/>/.test(adminJsx), true)
ok('el panel la pide una sola vez',
   (adminJsx.match(/useProgramaInbox\(/g) || []).length, 1)
ok('el chip sale de ahi',      /programa\.sinContestar > 0/.test(adminJsx), true)
ok('la tarjeta tambien',       (adminJsx.match(/programa\.sinContestar/g) || []).length >= 3, true)
ok('el hook cuenta los cuatro estados',
   estadosApi.every(e => hook.includes(`${e}: 0`)), true)
ok('y sin contestar son los nuevos', /sinContestar: cuentas\.nuevo/.test(hook), true)
ok('si el endpoint falla, devuelve la lista vacia y el panel abre igual',
   /setErr\(e\.message\)\s*\n\s*setRows\(\[\]\)/.test(hook), true)

/* ── 13. Cuando el alta se rompe ─────────────────────────────────────────
   Si el trigger del alta esta roto, Supabase contesta "Database error saving
   new user". Antes eso salia tal cual en pantalla y del otro lado no se
   enteraba nadie: un invitado al programa quedaba afuera en silencio. */
const { esFallaDeSistema, TEXTO_FALLA_DE_SISTEMA } = await import('../src/lib/altaErrores.js')

ok('el trigger roto cuenta como falla nuestra',
   esFallaDeSistema('Database error saving new user'), true)
ok('tambien el mensaje crudo de Postgres',
   esFallaDeSistema('record "new" has no field "owner_id"'), true)
ok('y un 500 de Supabase', esFallaDeSistema('unexpected_failure'), true)
ok('el mail repetido NO es falla nuestra',
   esFallaDeSistema('User already registered'), false)
ok('la contrasena corta tampoco',
   esFallaDeSistema('Password should be at least 8 characters'), false)
ok('ni quedarse sin internet',
   esFallaDeSistema('Failed to fetch'), false)
ok('sin mensaje, no se avisa', esFallaDeSistema(undefined), false)

const reg = await readFile(new URL('../src/components/pages/Registro.jsx', import.meta.url), 'utf8')
ok('el texto no tiene jerga de base de datos',
   /database|postgres|trigger|null/i.test(TEXTO_FALLA_DE_SISTEMA), false)
ok('y deja una salida', TEXTO_FALLA_DE_SISTEMA.includes('holaanmahub@gmail.com'), true)
ok('el alta avisa cuando falla el sistema',
   /esFallaDeSistema\(error\.message\)[\s\S]{0,220}notifyAdminSignupFailed/.test(reg), true)

const mail = await readFile(new URL('../src/lib/systemEmail.js', import.meta.url), 'utf8')
ok('el aviso sale una sola vez por mail y motivo',
   /sessionStorage\.getItem\(clave\)/.test(mail), true)

/* ── 14. La pagina abierta a buscadores y a modelos ──────────────────────
   Abrirla no es sacar el noindex: si robots.txt la sigue bloqueando, el
   crawler nunca llega a leer el meta. Y el schema no se escribe a mano,
   se deriva del texto visible, porque afirmar en los datos estructurados
   algo que la pagina no dice es exactamente lo que no hacemos.

   La pagina del programa se mudo de /primeros a /lab. Lo que se mueve en
   bloque son las tres referencias (canonical, sitemap, llms) mas el 301:
   si alguna se queda atras, el buscador ve dos URLs contando lo mismo.
───────────────────────────────────────────────────────────────────────── */
const robots = await readFile(new URL('../public/robots.txt', import.meta.url), 'utf8')
const sitemap = await readFile(new URL('../public/sitemap.xml', import.meta.url), 'utf8')
const llms = await readFile(new URL('../public/llms.txt', import.meta.url), 'utf8')
const vercel = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))

ok('robots.txt no bloquea /lab',
   /^Disallow: \/lab/m.test(robots), false)
ok('pero sigue bloqueando la app',
   /^Disallow: \/app\//m.test(robots), true)
ok('y la api', /^Disallow: \/api\//m.test(robots), true)
ok('la pagina pide ser indexada',
   /<meta name="robots" content="index, follow">/.test(pagina), true)
ok('con canonical absoluto',
   pagina.includes('<link rel="canonical" href="https://anmahub.com/lab">'), true)
ok('esta en el sitemap', sitemap.includes('<loc>https://anmahub.com/lab</loc>'), true)
ok('y en el catalogo que leen los modelos',
   llms.includes('https://anmahub.com/lab'), true)

/* La URL vieja no puede quedar muerta: estaba indexada y pudo circular en
   mensajes. Un 301 traslada lo que haya acumulado; un 404 lo tira. */
const r301 = vercel.redirects.find(r => r.source === '/primeros')
ok('la URL vieja redirige en vez de morir', !!r301, true)
ok('y manda a /lab', r301 && r301.destination, '/lab')
ok('de forma permanente', r301 && r301.permanent, true)
ok('y ya no queda la URL vieja suelta en el sitemap ni en llms',
   /anmahub\.com\/primeros(?![-\w])/.test(sitemap + llms), false)

const { derivar } = await import('./gen-schema-lab.mjs')
const schemaEsperado = derivar(pagina)
const schemaEmbebido = [...pagina.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map(m => JSON.parse(m[1]))
ok('el schema dice exactamente lo que dice la pagina',
   JSON.stringify(schemaEmbebido) === JSON.stringify(schemaEsperado), true)
ok('con las preguntas visibles adentro',
   schemaEmbebido[0].mainEntity.length, (pagina.match(/<summary>/g) || []).length)
ok('y son los tres pasos visibles', schemaEmbebido[1].step.length, 3)

/* El rubro dejo de ser obligatorio para bajar la friccion del formulario.
   Eso solo se sostiene si el servidor tambien lo tolera vacio: si alguien lo
   vuelve requerido alla, la pagina deja pasar solicitudes que rebotan. */
ok('el rubro no es obligatorio en la pagina',
   /id="f-rubro"[^>]*\brequired\b/.test(pagina), false)
ok('y el servidor solo lo valida si viene',
   /if \(rubro && !RUBROS\.includes\(rubro\)\)/.test(endpoint), true)

/* La pagina no habla de precio, y por eso no puede contradecir a la landing:
   ese fue el problema que tenia /primeros. Si algun dia se le agrega un monto,
   este assert obliga a decidir conscientemente como se cuenta el primer mes. */
ok('la pagina no afirma ningun precio',
   /\$\s?\d{1,3}\.\d{3}/.test(pagina), false)

/* ── 14b. Los dias que promete la pagina son los que da la cuenta ────────
   Un numero hardcodeado en el copy es una promesa que se vence sola: asi fue
   como la pantalla de registro llego a prometerle 7 dias a un invitado que
   tenia 30. La pagina es HTML estatico y no puede importar la constante, asi
   que el suite hace de puente: si alguien cambia TRIAL_DAYS_PROGRAMA y no el
   texto, esto falla antes del deploy en vez de fallar frente a la persona.
───────────────────────────────────────────────────────────────────────── */
const trialSrc = await readFile(new URL('../src/lib/trial.js', import.meta.url), 'utf8')
const diasPrograma = (trialSrc.match(/TRIAL_DAYS_PROGRAMA = (\d+)/) || [])[1]
ok('la constante del programa existe y es un numero', /^\d+$/.test(diasPrograma || ''), true)

const diasEnPagina = [...pagina.matchAll(/(\d+)\s*d[ií]as/g)].map(m => m[1])
ok('la pagina dice cuanto dura el acceso', diasEnPagina.length > 0, true)
ok('y no dice ningun numero distinto al que da la cuenta',
   diasEnPagina.filter(d => d !== diasPrograma), [])

/* ── 14c. Las imagenes que la pagina pide tienen que existir ──────────
   Una ruta mal escrita no rompe nada: el navegador deja el hueco con el
   texto alternativo y la pagina sigue andando. Nadie se entera hasta que
   lo ve un visitante.
────────────────────────────────────────────────────────────────── */
const rutasImg = [...pagina.matchAll(/src="(\/(?:fotos|screens)\/[^"]+)"/g)].map(m => m[1])
ok('la pagina referencia imagenes', rutasImg.length > 0, true)
const faltanImg = []
for (const r of rutasImg) {
  try { await readFile(new URL('../public' + r, import.meta.url)) }
  catch { faltanImg.push(r) }
}
ok('y todas existen en public', faltanImg, [])

/* Sin width/height el navegador no reserva el lugar y la pagina salta
   cuando cargan las fotos. */
const imgsSinMedida = [...pagina.matchAll(/<img\s[^>]*src="\/(?:fotos|screens)\/[^"]+"[^>]*>/g)]
  .map(m => m[0]).filter(t => !/width="\d+"/.test(t) || !/height="\d+"/.test(t))
ok('y todas reservan su lugar', imgsSinMedida.length, 0)

/* ── 15. La pantalla de registro promete lo que la cuenta da ────────────
   El invitado llega con ?p=primeros, la cuenta se crea con 30 dias y la
   pantalla decia "Probar gratis por 7 dias". La promesa se rompia en el
   peor momento posible: justo cuando la persona crea la cuenta.
───────────────────────────────────────────────────────────────────────── */
ok('la pantalla de registro no hardcodea los dias',
   /Probar gratis por 7 d[ií]as|'7 d[ií]as gratis/.test(reg), false)
ok('los lee del canal de adquisicion',
   /setDiasTrial\(trialDaysForChannel\(acq\.acquisition_channel\)\)/.test(reg), true)
ok('y los muestra en el boton y en el badge',
   (reg.match(/\$\{diasTrial\}|\{diasTrial\}/g) || []).length >= 2, true)

const banner = await readFile(new URL('../src/components/layout/PaymentDueBanner.jsx', import.meta.url), 'utf8')
const cuenta = await readFile(new URL('../src/components/pages/MiCuenta.jsx', import.meta.url), 'utf8')
ok('el aviso de prueba vencida no dice un numero que puede ser falso',
   /prueba de 7 d[ií]as/.test(banner), false)
ok('ni Mi cuenta', /despu[eé]s de los 7 d[ií]as/.test(cuenta), false)

// Sin distinguir mayusculas: lo que se protege es que el programa este
// nombrado, no como se escribe (hoy la marca va en versales, "ANMA LAB").
ok('el nombre del programa esta en la pagina',
   /ANMA Lab/i.test(pagina), true)

/* El id interno NO acompana al nombre: renombrarlo apaga el canal en
   silencio. Antes esto se verificaba mirando la pagina, pero la pagina ya
   no nombra el id — asi que el guardrail se ancla donde el id vive de
   verdad, que es el lector del parametro. */
const acqSrc = await readFile(new URL('../src/lib/acquisitionTracking.js', import.meta.url), 'utf8')
ok('el id no se toco: ?p=primeros sigue siendo el que abre el canal',
   /\(params\.get\('p'\) \|\| ''\)\.toLowerCase\(\) === 'primeros'/.test(acqSrc), true)
ok('y el panel invita con la URL nueva',
   tab.includes("'https://anmahub.com/lab'"), true)
ok('pero el link de acceso conserva el id',
   tab.includes("'https://anmahub.com/app/registro?p=primeros'"), true)

/* ── 16. El WhatsApp del programa no es opcional ────────────────────────
   En /primeros el campo es required y lo revalida el servidor. Pero el
   link de la invitacion lleva a /app/registro, donde el WhatsApp es
   opcional: un fundador podia crear la cuenta sin dejar telefono, y el
   programa entero se coordina por ahi.
───────────────────────────────────────────────────────────────────────── */
ok('en la pagina el campo es obligatorio',
   /id="f-wa"[^>]*\brequired\b/.test(pagina), true)
ok('y el navegador lo valida antes de enviar',
   /Revis[áa] el WhatsApp/.test(pagina), true)

const api = await readFile(new URL('../api/testing-signup.js', import.meta.url), 'utf8')
ok('el servidor lo valida de nuevo',
   /whatsapp\.replace\(\/\\D\/g, ''\)\.length < 13/.test(api), true)

ok('en el registro el WhatsApp es obligatorio, siempre',
   /validateWhatsApp\(wa, \{ required: true \}\)/.test(reg), true)
ok('y el canal del programa es el que lo decide',
   /setEsPrograma\(acq\.acquisition_channel === 'programa'\)/.test(reg), true)
ok('y el formulario ya no lo ofrece como opcional',
   /· opcional/.test(reg), false)

/* ── 18. Por Google tambien se pide el WhatsApp ────────────────────────
   El formulario de registro lo exige, pero "Registrarse con Google" no
   pasa por el formulario. Si Bienvenida no lo pide, esa cuenta queda sin
   telefono y no hay por donde escribirle.
───────────────────────────────────────────────────────────────────────── */
const bv = await readFile(new URL('../src/components/pages/Bienvenida.jsx', import.meta.url), 'utf8')

ok('Bienvenida pide el WhatsApp si la cuenta no tiene telefono',
   /!session\?\.user\?\.user_metadata\?\.contact_phone/.test(bv), true)
ok('y lo exige: no es un campo que se pueda dejar vacio',
   /validateWhatsApp\(wa, \{ required: true \}\)/.test(bv), true)
ok('lo guarda donde lo guarda el registro por mail',
   /updateUser\(\{ data: \{ contact_phone: toWaE164\(wa\) \} \}\)/.test(bv), true)
ok('la pantalla no ofrece saltearla',
   /(omitir|Omitir|más tarde|Más tarde|saltear|Saltear|ahora no|Ahora no)/.test(bv), false)

// Lo que importa de verdad: que no quede una salida que esquive el pedido.
// resolveNextUrl() solo se navega desde salirOPedirWa; si aparece suelto en
// otro lado, ese camino entra sin telefono.
ok('y no queda ninguna salida de OAuth que lo esquive',
   (bv.match(/navigate\(resolveNextUrl\(\)/g) || []).length, 1)

/* ── 17. El link del programa pisa al first touch, de verdad ───────────
   Esto NO es un assert de texto: corre el modulo real con un window y un
   sessionStorage de mentira. El bug era que getAcquisitionData() leia
   sessionStorage y salia antes, asi que la excepcion del programa -que
   estaba escrita y comentada- no se ejecutaba nunca. Un invitado que
   habia mirado anmahub.com en la misma pestana entraba con 7 dias.
   Va al final del suite a proposito: ensucia los globals.
───────────────────────────────────────────────────────────────────────── */
const nuevoStore = () => {
  const m = new Map()
  return { getItem: (k) => (m.has(k) ? m.get(k) : null),
           setItem: (k, v) => m.set(k, String(v)),
           removeItem: (k) => m.delete(k) }
}
globalThis.sessionStorage = nuevoStore()
globalThis.localStorage   = nuevoStore()
globalThis.document       = { referrer: '' }
globalThis.window         = { location: { href: 'https://anmahub.com/app/registro' } }

const { getAcquisitionData } = await import('../src/lib/acquisitionTracking.js')
const { trialDaysForChannel } = await import('../src/lib/trial.js')

const sinInvitacion = getAcquisitionData()
ok('una visita sin invitacion queda como directo',
   sinInvitacion.acquisition_channel, 'directo')

globalThis.window.location.href = 'https://anmahub.com/app/registro?p=primeros'
const conInvitacion = getAcquisitionData()
ok('y despues el link del programa la pisa',
   conInvitacion.acquisition_channel, 'programa')
ok('asi que al invitado le tocan 30 dias, no 7',
   trialDaysForChannel(conInvitacion.acquisition_channel), 30)

globalThis.window.location.href = 'https://anmahub.com/app/clientes'
ok('y no se pierde al navegar dentro de la app',
   getAcquisitionData().acquisition_channel, 'programa')

/* ── Salida ── */
const fallas = res.filter(r => !r.ok)
for (const f of fallas) {
  console.error(`FALLA: ${f.nombre}`)
  console.error(`  esperado: ${JSON.stringify(f.esperado)}`)
  console.error(`  real:     ${JSON.stringify(f.real)}`)
}
console.log(`\n${res.length - fallas.length}/${res.length} asserts OK`)
if (fallas.length) process.exit(1)
