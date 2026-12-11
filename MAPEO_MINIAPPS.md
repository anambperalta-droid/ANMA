# Mapeo de mini apps por necesidad · 11/12/2026

Derivado del código en `main` (`9337281`), no de memoria. Es el insumo para la
decisión de qué eje manda; todavía no hay código escrito para esto.

## 0. Los diagramas

- **Las 4 mini apps (el reparto vigente, dibujado):** https://claude.ai/artifact/MFCLbE3MxKiEjtEL2TeT9p
- Árbol de versiones por tiers, 23/10: https://claude.ai/artifact/C9hnLjK8aY7b42D3soRfxM
- Mapa datos + features + tiers, 23/10: https://claude.ai/artifact/1boj88fPNtmhHcSb9cKAo4

Los dos del 23/10 están sobre el **eje precio** y sus precios quedaron viejos
(proponían Basic gratis / Inter $8.900 / Premium $18.900; hoy la landing vende un
solo precio de $120.000 + $30.000 por mes). Lo que sigue valiendo de ahí es la
raíz: el inventario de lo ya construido.

---

## 1. Las 15 rutas de hoy

`src/components/layout/AppShell.jsx:403-422`. Trece pantallas en la sidebar más
`/mi-cuenta`, `/admin` y los redirects de compatibilidad.

| Ruta | Pantalla | Lee de | Módulo propuesto |
|---|---|---|---|
| `/` | Dashboard (`Historial.jsx`) | budgets, clients, products, insumos, compras | **Base** |
| `/clientes` | Clientes | clients, budgets | **Base** |
| `/config` | Configuración | todo | **Base** |
| `/guia` | Guía de uso | — | **Base** |
| `/mi-cuenta` | Mi cuenta | — | **Base** |
| `/importador` | Importador | clientes, proveedores, productos, insumos | **Base** (pestañas filtradas) |
| `/pedido`, `/presupuesto` | Nuevo pedido | budgets, clients, products | **Ventas** |
| `/catalogo` | Productos | products, suppliers | **Stock** |
| `/insumos` | Insumos | insumos | **Stock** |
| `/proveedores` | Proveedores | suppliers, compras, budgets, products | **Compras** |
| `/compras` | Compras | compras, suppliers, products | **Compras** |
| `/logistica` | Logística | shipments, tariffs, budgets, clients | **Entregas** |
| `/mensajes` | Mensajes WA | waTemplates, budgets, clients | **Seguimiento** |
| `/admin` | Admin global | — | fuera (solo global admin) |

Base = 6 rutas. El comercio que solo quiere controlar stock queda con 8
(base + Stock) en lugar de 15.

---

## 2. Los cinco módulos

| Módulo | La frase del usuario | Pantallas | Entidades propias |
|---|---|---|---|
| **Ventas** | "Quiero armar pedidos y cobrar" | Nuevo pedido | budgets |
| **Stock** | "Quiero saber qué tengo" | Productos, Insumos | products, insumos, stockMoves |
| **Compras** | "Quiero saber a quién le compro y a cuánto" | Proveedores, Compras | suppliers, compras |
| **Entregas** | "Quiero saber qué despaché" | Logística | shipments, tariffs |
| **Seguimiento** | "No quiero perder el contacto" | Mensajes WA | waTemplates |

Nota sobre Seguimiento: los botones de WhatsApp dentro de un pedido y en la
ficha del cliente viven en el Dashboard y en Clientes, o sea en la base. El
módulo es la pantalla de **plantillas y envío**, que es otra cosa y es de la
segunda semana, no del primer día.

---

## 3. Los cruces reales entre módulos

Lo que encontré leyendo, ordenado de más a menos problemático.

### 3.1 El descuento de stock vive en el Dashboard, no en Stock

`deductStockForOrder` y `restoreStockForOrder` se llaman **diez veces desde
`Historial.jsx`** (líneas 1394, 1400, 1427, 1449, 1490, 1514, 1543, 1549, 2998).
Cambiar el estado de un pedido o registrar un pago toca el stock de productos y
descuenta `dispatchInsumos`.

Es decir: el acoplamiento Ventas ↔ Stock está en la **base**. Si Stock está
apagado, marcar un pedido como entregado seguiría moviendo stock de productos
que el usuario no ve. Las dos llamadas tienen que quedar detrás del módulo. Es
el único acoplamiento que obliga a tocar lógica, no solo visibilidad.

### 3.2 El Importador cruza tres módulos

`Importador.jsx:9-42` tiene cuatro entidades: clientes (base), proveedores
(Compras), productos e insumos (Stock). Va en la base con las pestañas
filtradas por módulo activo, no dentro de Compras.

### 3.3 Hay links que caerían en el vacío

La tarjeta "Stock crítico" del Dashboard (`Historial.jsx:2017`) navega a
`/catalogo`. Compras tiene deep-link `?prov=&new=1`. El Portal del Cliente y los
links de WhatsApp apuntan a rutas que pueden ser de un módulo apagado.

Conclusión: **las rutas siguen vivas siempre.** Una pantalla de módulo apagado
muestra la puerta de activar, no `NoAccess`. Y las señales del Dashboard que
apuntan a un módulo apagado no se dibujan.

### 3.4 Configuración cruza todo, y el nombre "Módulos" ya está tomado

`Config.jsx:523-530` tiene ocho pestañas, y una se llama ya **"Módulos"**
(`id: 'modulos'`, short "Extras"): son los cuatro feature flags de
`FEATURE_FLAGS` (costo interno, margen en tabla, descuento por cliente, notas
internas). No son módulos en este sentido. Hay que renombrar esa pestaña antes
de usar la palabra, o la Configuración va a tener dos cosas distintas con el
mismo nombre.

Además: Logística lee `tariffs` de Config, y Mensajes lee `waTemplates`. Las
secciones de Configuración también se filtran por módulo.

### 3.5 Lo que resultó más fácil de lo esperado

- **Nuevo pedido no necesita el catálogo.** Los ítems aceptan texto libre;
  `productId` es opcional en todos los usos (`Presupuesto.jsx:554`, `1618`,
  `1702`). Ventas funciona sola.
- **El Dashboard ya se autoprotege en parte.** "Gastos" y "Resultado operativo"
  solo se dibujan si `totGastado > 0` (`Historial.jsx:2070-2071`), y "Stock
  crítico" solo si el contador es mayor que cero. El problema que anticipé —
  tarjetas en cero afirmando algo falso — es más chico de lo que dije: las
  tarjetas aparecen por dato, no por módulo. Queda el caso del que tenía
  Compras cargadas y apaga el módulo.
- **Compras tolera no tener Proveedores**: `supplierId: supplier?.id || null`
  (`Compras.jsx:579`). Igual van juntas en un módulo, porque es la misma
  pregunta del usuario.

---

## 4. Defaults sugeridos por rubro y tipo de venta

Pre-marcan las casillas del onboarding. **No deciden**: el usuario los ve y los
cambia. Un mayorista de indumentaria sí despacha; un almacén minorista no.

| Rubro | Minorista | Mayorista | Ambos |
|---|---|---|---|
| Indumentaria | Ventas, Stock | Ventas, Stock, Compras, Entregas | Ventas, Stock, Compras, Entregas |
| Tecnología | Ventas, Stock, Compras | Ventas, Stock, Compras, Entregas | Ventas, Stock, Compras, Entregas |
| Decoración | Ventas, Stock | Ventas, Stock, Compras, Entregas | Ventas, Stock, Compras, Entregas |
| Almacén | Ventas, Stock, Compras | Ventas, Stock, Compras, Entregas | Ventas, Stock, Compras, Entregas |

**Seguimiento queda apagado en los doce casos.** Se ofrece después del primer
cobro registrado, que es cuando la pantalla tiene sentido.

Dato existente: `cfg.rubro` y `cfg.tipoVenta` ya se guardan en el onboarding
(localStorage + `business_profiles.rubro` / `.tipo_venta`). Hoy los consume solo
Catálogo. El dato de entrada está, no hay que pedir nada nuevo.

---

## 5. Reglas que el mecanismo tiene que respetar

1. **Apagar no borra.** Se apaga la puerta, no el cuarto. Al reencender está todo.
2. **Las rutas no mueren.** Módulo apagado = puerta de activar, no error.
3. **Candado para precio, puerta para necesidad.** El candado promete que
   pagando se abre; en el eje necesidad no hay nada que comprar, así que un
   candado ahí miente.
4. **Nada en cero afirmando algo falso.** Si el número sería incorrecto, la
   tarjeta no se dibuja.
5. **Sin emojis**, y al sumar plata siempre `totalFinal || total`.

---

## 6. Lo que falta decidir

- **Qué eje manda.** Recomendación: la necesidad manda la pantalla, y el precio
  queda como un campo dormido del mismo registro de módulos. Hoy hay un solo
  precio en la landing ($120.000 + $30.000/mes, `index.html:1737`): el eje
  precio no está vendiendo nada todavía y no puede generar un upgrade porque no
  hay a dónde subir.
- **Si Ventas puede apagarse.** Las cinco de arriba son simétricas en el papel,
  pero un ANMA sin pedidos es una planilla de stock. Mi voto: Ventas se puede
  apagar, y si se apaga el Dashboard pasa a ser el de Stock.
- **Dónde se reenciende.** Configuración es lo obvio. La pregunta es si además
  va una entrada fija al pie de la sidebar ("Agregar módulos"), que es lo que
  haría que se descubra.

---

## 7. Revisión estratégica del 11/12, y lo que cambió

Tres cosas que no estaban bien pensadas en las secciones de arriba.

### 7.1 Son dos usuarios, no uno

ANMA se vende con **setup llave en mano**: los $120.000 incluyen que Ana
configure la cuenta y cargue los datos. Entonces la elección de secciones tiene
**dos usuarios distintos**:

1. **El que prueba solo** (7 días gratis, sin tarjeta). Nadie le explica nada, y
   es donde se abandona. Acá el valor es que vea poco.
2. **Ana durante el setup.** Ella está en la conversación. Acá el valor es otro:
   poder decir "esto hace lo que necesitás y nada más" y dejarlo configurado en
   dos minutos.

Consecuencia práctica: **el panel de Configuración va primero**, no la pregunta
del onboarding. El panel sirve desde el día uno incluso con cero altas nuevas, y
es lo que Ana puede usar caminando Avellaneda. La pregunta del onboarding sirve
solo cuando haya trials, que hoy casi no hay.

### 7.2 La tabla de 12 casos hacía muy poco trabajo

Mirando los defaults de la sección 4: Ventas y Stock daban encendidos en **12 de
12**, Seguimiento apagado en **12 de 12**. O sea que de cinco módulos, el rubro
solo movía **dos** (Compras y Entregas). Una tabla de doce filas para decidir dos
casillas es maquinaria de más, y además finge que el rubro sabe algo que no sabe.

**Cambio:** el rubro y el tipo de venta **ordenan** las opciones y marcan una
sugerida (`ordenSugerido()` / `moduloSugerido()` en `src/lib/modulos.js`), pero no
deciden. La tabla de la sección 4 queda como referencia de criterio, no como
mecanismo.

### 7.3 La compuerta del stock salió barata

En la sección 3.1 dije que había que tocar las nueve llamadas de `Historial.jsx`.
Está mal: `deductStockForOrder` y `restoreStockForOrder` viven en
`DataContext.jsx`, que ya tiene `cfg()` a mano. Son **dos salidas tempranas**, no
nueve parches. El acoplamiento era real; el arreglo no era caro.

### 7.4 Lo que esto no arregla

Tráfico casi nulo. Esto es trabajo de conversión sobre un embudo sin boca: con
cero altas, cero personas se abruman con trece pantallas. Sirve igual — sobre
todo para la conversación de venta cara a cara — pero el cuello de botella sigue
siendo `DIRECTORIOS_SOFTWARE.md` y salir al distrito de Avellaneda. Que las
secciones estén listas no mueve esa aguja.

### 7.5 Vocabulario

De cara al usuario se dice **"secciones"**, nunca "módulos" ni "mini apps". Son
las secciones de la barra lateral, que es lo que el usuario ve y puede
comprobar. "Mini app" promete apps separadas que no existen. En el código el
archivo se llama `modulos.js` y da igual.

---

## 8. Lo que quedó construido el 11/12

| Archivo | Qué |
|---|---|
| `src/lib/modulos.js` | **Nuevo.** Los 5 módulos, `moduloDeRuta()`, `modulosActivos()`, `rutaActiva()`, `ordenSugerido()`, `normalizarModulos()` |
| `src/components/pages/Config.jsx` | Pestaña **Secciones** con los cinco toggles. La pestaña vieja "Módulos" pasó a llamarse **"Opciones"** (eran feature flags). Soporta `?tab=secciones` |
| `src/components/layout/Sidebar.jsx` | Filtra las entradas por sección activa + entrada "Agregar secciones" al pie |
| `src/components/layout/AppShell.jsx` | `<ModuloCerrado>`: la puerta de activar. `Guard` la usa, así cubre las 8 rutas de módulo en un solo lugar. La hoja "Más opciones" también filtra |
| `src/components/layout/BottomNav.jsx` | La pestaña de una sección apagada no se dibuja |
| `src/components/layout/CommandPalette.jsx` | No ofrece pantallas ni resultados de secciones apagadas |
| `src/context/DataContext.jsx` | La compuerta del stock, dos salidas tempranas |
| `src/components/pages/Historial.jsx` | `stockCriticoCount` es 0 con Stock apagado: no se dibuja la señal **ni** se suma a "Hoy importa" |

**El guardrail que hace esto seguro de deployar:** si `cfg.modulos` no existe
— que es el caso de **todos** los workspaces de hoy — están las cinco secciones
activas. Nadie pierde una pantalla por deployar esto.

**Verificado:** build limpio, 16 de 16 asserts de `modulos.js` corriendo en el
navegador contra el dev server, y cero errores nuevos de eslint (los 17 que
quedan en esos archivos son previos).

**Sin verificar:** la UI no se cliquecó con una sesión real — hace falta entrar
con usuario — así que la pestaña Secciones, la puerta y la sidebar filtrada no se
vieron funcionando.

### 8.1 Segunda vuelta, el mismo día

| Archivo | Qué |
|---|---|
| `src/lib/modulos.js` | `opcionesFoco()`, `focoSugerido()`, `modulosDesdeFoco()` para la pregunta del onboarding |
| `src/components/pages/Onboarding.jsx` | La pregunta **¿Qué querés resolver primero?**: elección única entre Stock / Compras / Entregas / Seguimiento, más "Solo pedidos y cobros por ahora". Deja `cfg.modulos` escrito |
| `src/components/pages/Importador.jsx` | Cada entidad declara su `modulo`; las de una sección apagada no se ofrecen |
| `src/components/pages/Config.jsx` | En Listas: categorías de productos, de insumos y unidades solo con Stock; modalidades de entrega solo con Entregas |

**Dos decisiones de diseño que vale dejar escritas:**

1. **Ventas no figura entre las opciones del foco.** En los doce casos daba
   encendido, y cargar un pedido es cómo ANMA se prueba en la primera sesión:
   ofrecerlo como opción es ofrecer apagar la columna. Se puede apagar igual
   desde Configuración, que es donde esa decisión se toma a conciencia.
2. **Elección única, no cinco casillas.** Cinco checkboxes reproducen el
   problema que vinimos a resolver: la primera pantalla vuelve a pedir que
   entiendas todo junto. Una decisión de tres segundos, y el resto son puertas.

El rubro mueve la sugerencia de verdad en un solo caso: **almacén sugiere
Compras** (su pregunta diaria es a cuánto compró, no cuánto tiene); los otros
tres rubros sugieren Stock. El tipo de venta mueve el **orden**: mayorista o
ambos canales suben Entregas al segundo puesto. No se inventó más variedad que
la que el dato permite sostener.

**Verificado en la segunda vuelta:** build limpio, 19 asserts en el navegador
(uno falló por una expectativa mal escrita mía, no por el código: almacén
mayorista ordena compras > stock > entregas, que es lo correcto), y cero errores
nuevos de eslint.

**Pendiente de este frente:**
- La UI no se cliquecó con sesión real en ninguna de las dos vueltas.
- `public/demo.html` de la landing muestra las trece pantallas: si el mensaje de
  venta pasa a ser "arrancás con lo que necesitás", el demo lo contradice.
- Las tarifas de Entregas y las plantillas de Seguimiento se editan dentro de sus
  propias pantallas, no en Configuración: no hacía falta filtrarlas.

---

## 9. El reparto definitivo: central + 3 mini apps

Ana pidió ver **los tiers desglosados como mini apps**: las tres por separado
más la central de siempre, sin que ninguna sección quede afuera. Eso cambia el
reparto de cinco módulos a **una central y tres mini apps**, y de paso cierra
los dos ejes en uno solo.

### 9.1 El reparto

| Unidad | Se apaga | Pantallas | `tier` (dormido) |
|---|---|---|---|
| **Central** | **No** | Dashboard, Nuevo pedido, Clientes, Importador, Configuración, Guía, Mi cuenta | el de arranque |
| **Stock** | Sí | Productos, Insumos | `inter` |
| **Compras** | Sí | Proveedores, Compras | `inter` |
| **Seguimiento** | Sí | Logística, Mensajes WA | `premium` |

Es **el mismo corte que proponía el árbol de tiers del 23/10**, dicho en
términos de necesidad en lugar de plata: la central era "salgo del cuaderno",
Stock y Compras eran el intermedio, Logística era el de arriba. Lo que cambia es
que no se cobran aparte: se prenden y se apagan. El campo `tier` queda escrito
en cada mini app para el día que haya niveles, y ese día el reparto de pantallas
no se rehace.

### 9.2 Qué cambió respecto de los cinco módulos

- **Ventas dejó de ser módulo y pasó a la central.** Daba encendido en los doce
  casos, y cargar un pedido es cómo ANMA se prueba el primer día.
- **Entregas y Seguimiento se juntaron en una.** Logística y Mensajes WA son la
  misma pregunta: qué pasa con el pedido después de venderlo — dónde está y
  cómo le aviso al cliente.
- **Un reparto viejo guardado no rompe nada.** `modulosActivos()` filtra los ids
  que ya no existen, así que un `cfg.modulos` con `'ventas'` adentro queda
  limpio y Ventas pasa a ser central, o sea siempre accesible.

### 9.3 Cobertura

Las 16 rutas reales de `AppShell.jsx` están repartidas: **10 en la central, 2 por
cada mini app, ninguna afuera y ninguna en dos lugares.** Quedan tres sin
repartir a propósito: `/ventas` redirige a `/`, `/admin` es del admin global de
ANMA y no del comercio, y `*` es la pantalla de no encontrado.

`rutasSinRepartir()` en `src/lib/modulos.js` lo chequea, y el assert corre en
`npm run test:modulos`: si alguien agrega una pantalla y se olvida de
repartirla, falla.

### 9.4 Vocabulario, revisado

Antes había dicho de no usar "mini apps" de cara al usuario, porque promete
aplicaciones separadas. **Se usa igual, que es la palabra de Ana**, y la promesa
se vuelve verificable diciendo al lado lo que comparten: el panel de
Configuración abre con *"Tres mini apps sobre una misma central: comparten tu
cuenta y tus datos — no son instalaciones aparte"*. Así "mini app" significa
unidad que se prende y se apaga, que es lo que son.

La pestaña de Configuración quedó **"Mini apps"** (la de feature flags sigue
siendo **"Opciones"**).

### 9.5 Lo que se construyó

| Archivo | Qué |
|---|---|
| `src/lib/modulos.js` | Reescrito: `CENTRAL`, 3 `MODULOS` con `tier`, `TODO`, y `rutasSinRepartir()` |
| `scripts/test-modulos.mjs` | **Nuevo.** 47 asserts, `npm run test:modulos`. Cuida sobre todo la cobertura de rutas |
| `package.json` | El script `test:modulos` |
| `Onboarding.jsx` | La pregunta pasa a "¿Con cuál de las mini apps querés arrancar?" · 3 opciones + "Solo la central por ahora" |
| `Config.jsx` | Pestaña "Mini apps" con 3 toggles; la nota de "ninguna prendida" dice lo que queda, que es bastante |
| `Sidebar.jsx` · `AppShell.jsx` · `Importador.jsx` · `DataContext.jsx` · `Historial.jsx` | Vocabulario y comentarios al día |

**Verificado:** build limpio, **47/47 asserts**, cero errores nuevos de eslint
(los 17 de esos archivos son previos), y el diagrama mirado en el navegador.

**Sin verificar, igual que antes:** la UI de la app no se cliquecó con una
sesión real.

### 9.6 Un detalle que mordió y conviene recordar

Un script de edición dejó un acento **descompuesto** en `Config.jsx` (una `a`
más una tilde combinante U+0301 en lugar de `á`). Se ve igual en pantalla pero
no matchea en una búsqueda de texto. Si una edición por script falla sin
motivo aparente, normalizar a NFC antes de buscar.

---

## 10. Lo que faltaba para que el reparto se note

Repartir las rutas no alcanzaba: quedaban tres lugares donde la app seguía
hablando como si tuviera las trece pantallas.

### 10.1 La barra lateral ahora muestra las mini apps

Antes los grupos eran **Ventas · Inventario · Operaciones · Herramientas**, y
"Inventario" mezclaba Stock (Productos, Insumos) con Compras (Proveedores,
Compras). O sea: prendías **Compras** y aparecían dos pantallas adentro de un
grupo llamado **Inventario**. El nombre de lo que acababas de prender no estaba
en ninguna parte.

Ahora hay **un grupo por mini app, con el mismo nombre**:

| Grupo | Qué es | Abierto por defecto |
|---|---|---|
| Ventas | central | sí (no se pliega) |
| **Stock** | mini app | sí |
| **Compras** | mini app | sí |
| **Seguimiento** | mini app (era "Operaciones") | no |
| Herramientas | central | no |

El grupo entero no se dibuja si su mini app está apagada — ni las entradas ni el
título. Así la barra lateral **es** la lista de lo que tenés prendido, sin ir a
Configuración a mirar.

Detalle menor: el plegado se guarda en `localStorage` por id de grupo, y los ids
cambiaron (`inventario`, `operaciones` ya no existen). Las claves viejas quedan
huérfanas y se ignoran; cada grupo nuevo arranca con su `defaultOpen`. No hay
que migrar nada.

### 10.2 El tour de bienvenida no promete lo que no hay

Tenía cuatro pasos fijos, y el tercero era *"Tu catálogo, siempre al día"*
apuntando a Productos. Con Stock apagado ese paso le mostraba a alguien una
pantalla que no tiene, y el resaltado no encontraba el botón en la barra: se
quedaba señalando la nada.

Ahora los pasos se filtran por mini app activa. Además el primero decía
*"Ventas, cobros, stock y clientes"*: con Stock apagado dice **"Ventas, cobros y
clientes"**. El CTA de cierre se recalcula, así que el último paso siempre dice
"Empezar" aunque se haya filtrado uno del medio, y los puntitos del progreso
cuentan los pasos reales.

Verificado: sin `cfg` da 4 pasos, con Stock apagado da 3.

### 10.3 La Guía de uso queda completa, a propósito

`Guia.jsx` es un iframe de `public/recursos/guia.html`, el mismo archivo que ve
el público sin loguearse. **No se filtra**: es documentación del producto, no
una pantalla de la app. Leer sobre Logística sin tenerla prendida no es una
promesa rota — es enterarse de que existe, que es justo lo que queremos cuando
el comercio crezca. Lo que se bloquea son pantallas, no lo que se puede leer.

### 10.4 El bug que dejó el refactor, y el assert que lo cuida

Al pasar de cinco módulos a tres, `Config.jsx` quedó con
`activos.has('entregas')` — un id que había dejado de existir. No rompía el
build ni tiraba error: **la lista de "Modalidades de entrega" simplemente no se
dibujaba nunca**, porque un id mal escrito da siempre `false`. Falla callado,
que es la peor forma de fallar.

Corregido a `'seguimiento'`, y agregado un assert que **lee el fuente** y
verifica que todo id literal usado en `activos.has(...)` o `moduloActivo(...)`
exista de verdad. Son 49 asserts ahora. Si mañana se renombra una mini app, el
test canta dónde quedó el nombre viejo.

---

## 11. WhatsApp no es de ninguna mini app

Ana preguntó si WhatsApp estaba en una sola sección y si no debería estar en
más. La respuesta tiene dos partes, y la segunda es un error mío.

### 11.1 El botón de WhatsApp ya está en ocho pantallas

No es una sección: es una acción que vive donde estás parado.

| Pantalla | Usos de `wa.me` / `buildWAMsg` |
|---|---|
| Ventas | 7 |
| Clientes | 6 |
| Presupuesto | 5 |
| Proveedores | 5 |
| NotificationBell | 4 |
| Dashboard (Historial) | 3 |
| Logística | 2 |
| Mensajes WA | 1 |

`lib/waMsg.js` — `buildWAMsg`, `openWAFor`, `sharePortalCliente` — **no lee
`waTemplates`**: arma el mensaje solo. Así que esos botones andan aunque nunca
se haya abierto la pantalla de plantillas, y ninguna mini app los apaga. Eso ya
estaba bien y no se tocó.

### 11.2 La pantalla de plantillas estaba en la mini app equivocada

`Mensajes.jsx` es la **biblioteca**: 62 plantillas en cinco etapas.

| Etapa | Plantillas |
|---|---|
| Captación | 12 |
| Presupuestos | 14 |
| **Pagos** | **20** |
| Logística | 8 |
| Post-Venta | 8 |

**54 de 62 no tienen nada que ver con despachar.** Pagos sola es un tercio de la
biblioteca, y cobrar es trabajo de la central. Un comercio que no hace envíos
—el cliente se lleva la bolsa del mostrador— igual persigue cobros y manda
presupuestos.

Dejarla en Seguimiento significaba que apagar los envíos te quitaba las
plantillas de cobro. Mal corte.

**Mensajes WA pasa a la central.** Seguimiento queda con Logística sola, y su
pregunta se afina: de *"seguir el pedido después de venderlo"* a **"saber dónde
está el pedido después de venderlo"**.

### 11.3 Lo que sí depende de la mini app

Adentro de Mensajes WA, la **solapa Logística** (8 plantillas) se esconde si
Seguimiento está apagada. Las plantillas no se borran: vuelven si la prende de
nuevo. Si la solapa abierta era esa, la pantalla cae en la primera visible en
lugar de quedar en blanco.

### 11.4 Reparto nuevo

`central: 11 · stock: 2 · compras: 2 · seguimiento: 1`, 16 rutas, ninguna
afuera. 51 asserts.

Queda una mini app de una sola pantalla. Es legítimo — la pregunta nunca fue
cuántas pantallas trae sino si es una necesidad que tenés o no tenés — pero en
la barra lateral se ve un grupo "Seguimiento" con una sola entrada,
"Logística". Se dejó así por consistencia con las otras dos y porque si
aparecen más pantallas de despacho van ahí. Si molesta, la alternativa es
renombrar la mini app a **Entregas**, pero eso cambia el id y un `cfg` guardado
con `'seguimiento'` se limpiaría solo: hay que hacerlo con migración, no de una.

---

## 12. La mini app se llama Entregas

Quedarse con Logística sola dejó a "Seguimiento" como una palabra de más: un
grupo con un solo ítem, dos nombres para la misma cosa. Y había un problema que
no había visto — **el nombre ya estaba ocupado**: el Dashboard tiene una solapa
`seguimiento` que lista los presupuestos esperando respuesta
(`Historial.jsx:1841`). Dos cosas distintas con el mismo nombre en la misma app.

**Entregas** es lo que diría un comerciante, y la pregunta queda *"saber dónde
está lo que vendiste"*.

### 12.1 La migración

Renombrar un id **no puede apagar una mini app sin avisar**. `modulosActivos()`
descarta los ids que no conoce, así que sin migración un `cfg.modulos` guardado
como `['seguimiento']` habría quedado vacío de un deploy para el otro, en
silencio y sin error.

```js
const ALIAS = { seguimiento: 'entregas' }
export const migrarId = (id) => ALIAS[id] || id
```

Se aplica en `modulosActivos()` (leer) y en `normalizarModulos()` (guardar).

Es **migración de lectura**, no un script que reescribe la base:

- **Idempotente.** Traducir dos veces da lo mismo.
- **Sin ventana rota.** No hay un momento en que los datos estén a medio migrar,
  ni un deploy que haya que coordinar con una corrida.
- **Se pone al día sola.** Lo guardado se reescribe canónico la próxima vez que
  el usuario toque un toggle, porque ahí pasa por `normalizarModulos()`.

**Una entrada de `ALIAS` no se borra nunca**, aunque parezca vieja: alcanza con
un workspace que no abrió la app desde entonces para que haga falta. Está
anotado en el código.

### 12.2 Asserts

Seis nuevos, 57 en total: que el cfg viejo se lea como `entregas`, que
`/logistica` siga abierta con el cfg viejo, que un cfg mezclado
(`['ventas','seguimiento','stock']`) se traduzca y se limpie a la vez, que
guardar también traduzca, que traducir dos veces dé lo mismo, y que un id que
nunca existió se siga descartando.
