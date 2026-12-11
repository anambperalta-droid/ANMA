# Handoff — La landing tiene que contar las mini apps

**Fecha:** 11/12/2026 · **Repo:** `anambperalta-droid/ANMA` · **Main:** `60707a0`, todo pusheado y deployado.

El foco del próximo chat es **uno solo: la landing de ANMA Hub**. El producto
cambió hoy y la landing todavía cuenta el producto viejo.

---

## 1. Qué cambió en el producto (lo que hay que comunicar)

ANMA Hub dejó de ser una app de trece pantallas. Ahora es **una central que
viene siempre, más tres mini apps que se prenden y se apagan**:

| Unidad | Se apaga | Pantallas | Para quién |
|---|---|---|---|
| **Central** | **No** | Dashboard, Nuevo pedido, Clientes, Mensajes WA, Importador, Configuración, Guía | El que sale del cuaderno: vende, cobra, manda el PDF |
| **Stock** | Sí | Productos, Insumos | El que tiene mercadería y se queda sin saber |
| **Compras** | Sí | Proveedores, Compras | El que repone seguido y no sabe si el margen le cierra |
| **Entregas** | Sí | Logística | El que despacha. Si el cliente se lleva la bolsa, sobra |

Las ocho combinaciones son válidas, **incluida la de ninguna**: te queda la
central, y a muchos comercios les alcanza.

**No se cobran aparte.** Hay un solo precio. Las mini apps separan *qué usás*,
no *cuánto pagás*. Esto es importante para no escribir nada que suene a plan,
upgrade o "desbloqueá".

Diagrama de las cuatro, dibujadas: https://claude.ai/artifact/MFCLbE3MxKiEjtEL2TeT9p
Detalle técnico y decisiones: `MAPEO_MINIAPPS.md`.

---

## 2. Qué dice la landing hoy

`index.html` (145 KB, HTML estático puro en la raíz). Secciones, en orden:

1. Hero — h1: *"La app de gestión con **inteligencia comercial**"*
2. Cómo funciona
3. Así se ve por dentro
4. También en tu bolsillo
5. Tu día con ANMA
6. De trabajar a los saltos, …
7. **Para quién es**
8. Tu tiempo vale
9. Preguntas frecuentes

**Ni la landing ni el demo dicen "mini app" ni "módulo" ni una sola vez.**
Cuentan una app entera, igual para todos.

### El hallazgo que más sirve

La sección **"Para quién es"** ya segmenta. El problema es **por qué eje**:

> *Cada rubro tiene su ritmo, el tuyo también*
> — Tiendas de indumentaria · Decoración y hogar · Tecnología y electrónica

Segmenta **por rubro**. Y el rubro es justo lo que **no** decide: un mayorista
de indumentaria despacha y un almacén minorista no; dos tiendas de ropa del
mismo tamaño necesitan cosas distintas. Eso ya se midió al construir las mini
apps — se probaron doce combinaciones de rubro × tipo de venta y el rubro movía
dos casillas de doce. Por eso en la app el rubro **ordena y sugiere, no decide**
(ver `ordenSugerido()` en `src/lib/modulos.js`).

O sea: la estructura para hablarle a cada uno **ya existe en la landing**. Lo
que hay que cambiar es el criterio con que corta. De *"¿de qué rubro sos?"* a
**"¿qué necesitás?"**.

### Lo que contradice el mensaje nuevo

`public/demo.html` (160 KB) muestra **todas las pantallas juntas**: Dashboard,
Clientes, Productos, Insumos, Proveedores, Logística, Mensajes WA. Es la foto
del producto viejo. Si la landing pasa a decir "arrancás con lo que necesitás",
el demo dice lo contrario.

---

## 3. Lo que hay que resolver (no está decidido)

Esto es trabajo del próximo chat, no una instrucción:

1. **¿El h1 cambia?** Hoy es "inteligencia comercial", que es una promesa de
   resultado. "Arrancás con lo que necesitás" es una promesa de forma. No es
   obvio que convenga cambiarlo — puede que las mini apps vayan más abajo.
2. **¿"Para quién es" se reescribe por necesidad en vez de por rubro?** Es el
   candidato más fuerte: la sección existe, el lugar es el correcto, cambia el
   criterio.
3. **¿Qué se hace con `demo.html`?** Mostrar las cuatro por separado, mostrar
   solo la central, o dejarlo.
4. **¿Dónde entra que son opcionales sin ser un plan?** Es la trampa: "mini
   app" suena a comprar aparte. En la app se resolvió diciendo al lado lo que
   comparten — *"comparten tu cuenta y tus datos, no son instalaciones
   aparte"*. La landing necesita su propia versión de esa frase.

### Una advertencia honesta

Hoy mismo Ana, que es la dueña del producto, preguntó **"¿en qué parte veo las
mini apps?"** mirando una captura donde los grupos de la barra lateral decían
STOCK, COMPRAS y ENTREGAS. Si la dueña no las ve, un visitante tampoco.

Eso dice dos cosas. Una: el concepto necesita que alguien lo nombre, no se
deduce solo. Dos: **con las tres prendidas no se nota nada**, así que mostrar
"la app completa" y decir "es modular" al lado no alcanza. Si la landing lo va
a contar, tiene que mostrar la diferencia, no afirmarla.

---

## 4. No negociables

- **Ana no tiene redes para ANMA y no las va a desarrollar.** Tampoco LinkedIn.
  No proponer publicar en redes, ni como canal ni como ejemplo.
- **El precio es decisión cerrada:** $120.000 de entrada + $30.000/mes. Aparece
  3 veces cada uno en `index.html`. No tocar, no proponer planes, no proponer
  freemium. Las mini apps **no** son niveles de precio.
- **Voz rioplatense cálida y profesional.** Sin jerga ("guita", "al vuelo", "al
  toque"). Sin emojis.
- **Lo que la interfaz afirma tiene que poder comprobarse.** Precedente: decía
  "Cifrado E2E" y no era cierto; salió de los siete lugares donde estaba.
  Si la landing dice "arrancás con lo que necesitás", tiene que ser verdad en
  la app — y lo es, pero cualquier otra afirmación hay que poder sostenerla.
- **ANMA no factura ante ARCA.** No prometerlo ni insinuarlo.
- **Nada de Tailwind** y **nada de CDNs**: la landing quedó sin terceros, con
  sprite de iconos propio y fuentes en `public/fonts`, CSP cerrado. No romper
  eso. (Ojo histórico: el Tailwind del CDN pisaba el CSS local.)
- **Tipografía:** la landing usa **Figtree** con el sistema de Pilot (600, sin
  tracking negativo). La app usa Fraunces. No mezclar.
- **Color por función:** violeta = marca, verde = solo botones, amarillo = solo
  sobre oscuro. Sobre el crema los tintes claros dan 1.06:1, así que **no
  delimitan**: no usarlos para separar bloques.
- **Paleta:** rampas de violeta Nave + crema `#F5EFE4`, espacios de 44px.
  La landing está en **0 fallos AA**; que siga así.
- **Mobile first ya está terminado.** No rehacerlo, no "mejorarlo" de paso.
- **El service worker cachea.** "No veo los cambios" suele ser caché: incógnito
  o unregister, **nunca** "borrar datos del sitio".

---

## 5. Lo que NO es este chat

- No tocar la app. El reparto de mini apps está cerrado, deployado y con 63
  asserts cuidándolo (`npm test`). Si algo de la app aparece roto, anotarlo y
  seguir con la landing.
- No rediseñar la landing. El rediseño de noviembre está terminado y a Ana le
  gusta. Esto es **mensaje**, no estética.
- No es SEO. Hay un plan aparte (`PLAN_GEO_SEO.md`,
  `HANDOFF_GEO_DIFUSION_NOV2026.md`).

---

## 6. De fondo, y vale decirlo

El tráfico es casi nulo. Mejorar cómo la landing explica las mini apps es
trabajo de **conversión sobre un embudo que casi no tiene boca**. Vale hacerlo
—es barato y el mensaje nuevo es mejor que el viejo— pero no es lo que va a
mover la aguja.

Lo que la movería sigue siendo lo de siempre, y es independiente de esto:
cargar los directorios con `DIRECTORIOS_SOFTWARE.md` en la mano (son **dos**
formularios, no cinco) y salir al distrito de Avellaneda. Está en
`LEADS_Y_MENSAJES.md`.
