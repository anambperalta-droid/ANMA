# El programa — anmahub.com/lab

> **30/12/2026 — La página se rehizo como ANMA Lab y se mudó a `/lab`.**
> `public/primeros.html` se borró y `/primeros` quedó como redirect 301 a
> `/lab` en `vercel.json`. El mensaje cambió entero: ya no se vende un
> programa con precio e implementación incluida, sino una prueba gratuita a
> cambio de la experiencia de quien la usa. **La página no menciona precio ni
> cantidad de días**, y hay un test que lo sostiene.
>
> Lo de abajo describe la etapa anterior ("Programa Fundadores", 22 al
> 27/12). Sigue valiendo todo lo que no sea la página: el circuito del alta,
> el panel, la tabla y los mails no se tocaron.

> El id sigue siendo `primeros`: el parametro `?p=primeros` y la tabla
> `programa_primeros` no se tocan, porque renombrarlos invalidaria las
> invitaciones ya enviadas. Es el mismo motivo por el que la URL vieja
> redirige en vez de morir.

**Fecha:** 22/12/2026. Sitio paralelo a la landing pública, con la misma
identidad, para invitar a un grupo chico a probar ANMA Hub 30 días.

No se toca `index.html`: son archivos aparte, en el mismo repo y el mismo
deploy.

---

## Los dos links

| Link | Para qué |
|---|---|
| `https://anmahub.com/primeros` | **La invitación.** Explica el trato y tiene el formulario. Es el que mandás por WhatsApp o dejás en una tarjeta. |
| `https://anmahub.com/app/registro?p=primeros` | **El alta con 30 días.** Este link ES lo que da los 30 días. Sin el `?p=primeros`, la cuenta arranca con 7, como cualquiera. |

La página no está indexada: lleva `noindex` y está en `Disallow` de
`robots.txt`. No aparece en Google ni en el menú de la landing. Se entra
solo si tenés el link.

---

## Qué pasa cuando alguien completa el formulario

1. El navegador postea a **`/api/testing-signup`**.
2. El endpoint guarda la inscripción en la tabla `programa_primeros` y
   **te manda un mail** con todos los datos y el link directo a su WhatsApp.
3. La persona ve la confirmación y un botón **"Seguir por WhatsApp"** con el
   mensaje ya escrito, para que el contacto arranque ahí mismo.

Si el servidor falla o la tabla todavía no existe, **no se pierde nadie**: la
pantalla igual arma el mensaje de WhatsApp con sus datos y le pide que te lo
mande. Es la red de seguridad del formulario.

---

## Lo que tenés que hacer vos

1. **Correr `SUPABASE_PROGRAMA_PRIMEROS.sql`** en Supabase → SQL Editor → Run.
   Crea la tabla, el índice único por mail y deja RLS prendida sin políticas
   (solo el endpoint, que usa service role, puede escribir).
   Hasta que lo corras, la página funciona y los mails llegan: lo único que
   falta es la lista guardada.
2. **Mandar el link.** `anmahub.com/primeros` a quien quieras invitar.
3. **Cuando alguien se anota**, te llega el mail y aparece en el panel, en la
   pestaña **Programa**. Desde ahí le escribís y le mandás el acceso: los dos
   mensajes ya están escritos.

### Una advertencia de infraestructura

Vercel Hobby permite **12 funciones serverless** por deploy y con
`api/primeros.js` quedamos en **11**. Queda un lugar. Cuando haga falta una
función más, hay que juntar dos de las que existen en una sola (por ejemplo
las de Mercado Pago) o subir de plan. Hay un assert que lo controla: si
alguien agrega la número 13, `npm test` falla antes del deploy.

Para mirar la lista: **Panel → pestaña Programa**. No hace falta SQL.

### La bandeja del panel

`/app/admin` → **Programa**. Es una cola de trabajo, no una tabla: cada
solicitud se lee entera —el rubro, lo que quiere ordenar, con qué mini apps
arrancaría y, sobre todo, lo que escribió con sus palabras— y se responde
desde ahí.

| Lo que hay | Para qué |
|---|---|
| **Primer mensaje** | Abre WhatsApp con la respuesta ya escrita y marca la solicitud como contestada. |
| **Mandarle el acceso** | El mensaje con el link `?p=primeros`, para cuando ya le cargaste los datos. |
| **Estado** | Sin contestar → Le escribí → Entró / No va. |
| **Cargarle los datos** | Pegás su lista de precios o su cartera de clientes y queda cargada **en su cuenta**. |
| **Anotar** | Lo que quieras acordarte: qué te dijo, cuándo quedaron. |
| **Copiar invitación / acceso** | Los dos links, al portapapeles. |

La tabla **no se puede leer desde el navegador**: tiene RLS sin políticas y
REVOKE para `anon` y `authenticated`, porque son datos de contacto de gente
que todavía no es cliente. La trae `api/primeros.js`, que verifica que el JWT
sea de un admin y recién ahí entra con service role.

Si todavía no corriste el SQL, la pestaña lo dice con todas las letras en vez
de mostrar un error rojo.

### Cómo te enterás de que llegó una

Además del mail, el panel te lo dice solo: si hay solicitudes sin contestar,
aparece una tarjeta arriba de todo —**"Solicitudes sin contestar"**, con el
número— y la pestaña Programa lleva un punto rojo con la cuenta. La tarjeta no
aparece cuando no hay nada esperando: una tarjeta en cero es ruido.

El número sale del mismo pedido que la lista (`src/lib/useProgramaInbox.js`),
así que no pueden discrepar. Si cada uno pidiera lo suyo tendrías el chip
diciendo 3 y la lista mostrando 4, y no sabrías a cuál creerle.

### Cargarle los datos antes de que entre

Es la promesa central del programa —*"los dejo cargados antes de tu primer
ingreso"*— y hasta ahora no había forma de cumplirla: la RLS de
`anma_user_data` deja que un admin **lea** cualquier workspace pero no que lo
**escriba**.

Cómo funciona: pegás la lista como la tengas (de Excel, CSV, separada por
comas o por tabs) y la lee **el mismo parser del Importador de la app** — no
hay una segunda forma de interpretar una lista de precios. Antes de escribir
nada te muestra qué va a pasar: cuántas se agregan, cuántas se actualizan,
con cuántas queda. Recién ahí se carga.

Tres cosas que lo hacen seguro:

- **Fusiona, no reemplaza.** Lo que coincide por nombre se actualiza y
  conserva su id; lo nuevo se agrega; **nunca se borra nada**.
- **No hay selector de workspaces.** La cuenta se resuelve por el mail de esa
  solicitud. No se puede elegir mal y pisarle el catálogo a un cliente que
  paga.
- **Si todavía no creó la cuenta, te lo dice** y no hace nada: primero hay que
  mandarle el acceso.

La regla de qué es "el mismo producto" vive en `src/lib/importMerge.js` y la
usan los dos lados, la app y el servidor. Estaba adentro de `DataContext`;
copiarla hubiera sido el peor camino: dos lugares decidiendo distinto es como
se duplica un catálogo entero sin que nadie se entere.

Igual, si alguna vez lo querés en crudo:

```sql
SELECT created_at::date AS dia, nombre, negocio, rubro, whatsapp, estado
  FROM programa_primeros
 ORDER BY created_at DESC;
```

---

## Cómo se implementaron los 30 días

El trial era **7 días fijos** en el código. Ahora la duración vive en el
`user_metadata` de cada cuenta (`trial_days`), y **todo lo que mira el trial
lee ese valor**, cayendo a 7 si no está. Las cuentas que ya existen no cambian
en nada.

| Archivo | Qué hace |
|---|---|
| `src/lib/acquisitionTracking.js` | Reconoce el canal `programa` desde `?p=primeros` o los utm. |
| `src/lib/trial.js` | `trialDaysOf(meta)` y `trialDaysForChannel(canal)`. El portón de la app usa el primero. |
| `src/components/pages/Registro.jsx` | Alta por mail: guarda `trial_days: 30` si vino por el programa. |
| `src/context/AuthContext.jsx` | Alta por Google: lo mismo, leyendo lo capturado antes del redirect. |
| `api/cron-daily.js` | Los mails de "te quedan 2 días" usan la duración de esa cuenta. **Sin esto, a un invitado le llegaba el aviso de vencimiento en el día 5 de una prueba de 30.** |
| `src/components/pages/Admin.jsx` | El panel muestra 30 días para los workspaces con canal `programa`, en vez de marcarlos vencidos. |

### Un bug que apareció en el camino

`Bienvenida.jsx` actualizaba el workspace con `.eq('owner_id', userId)` — y
`workspaces` **no tiene** `owner_id`: la clave es `workspaces.id`. Es el mismo
bug que arregló la migración de junio, que había vuelto en este archivo. Por
eso **las altas por Google nunca le pegaron el canal de adquisición al
workspace**. Quedó arreglado; de paso es lo que hace que el panel pueda
reconocer a los del programa.

---

## Decisiones de contenido, y por qué

- **El registro es B2B, no conversacional.** Le habla a alguien que decide una
  compra para su comercio: *operación, cartera de clientes, cobranza, margen,
  puesta en marcha, abono*. Se mantiene el voseo y la calidez, pero sin
  informalidad: nada de "te lo dejo cargado" ni "charlamos diez minutos". La
  referencia de tono es un SaaS B2B argentino que le vende a dueños de negocio.
- **Habla Ana, en primera persona.** *Cargo tu catálogo*, *te respondo yo*,
  *la implementación la hago yo*. La primera versión usaba un "nosotros"
  corporativo que se contradecía con la propia página, que dice que no hay un
  equipo comercial atrás. El plural levanta el registro pero pide creer en una
  estructura que no existe, y acá lo que no puede afirmarse no se afirma.
  Siguen en plural solo los verbos que son de los dos: *coordinamos*,
  *acordamos la fecha*. **Si se escribe algo nuevo para esta página, va en
  primera persona.**
- **El eje es un acuerdo, no una promoción.** La sección "Qué incluye / qué te
  pido" está escrita de los dos lados a propósito: pedirle a alguien que
  pruebe algo sin cargo suena a trabajo gratis, salvo que se diga qué recibe a
  cambio. Lo que recibe es **la puesta en marcha hecha**, que responde exacto a
  la objeción de la guía de campo ("es mucho para mí").
- **Cerrado por Ana, no volver sobre esto.** El h1 —"Tu operación ordenada en
  30 días, con tus datos ya cargados"— y el "los lugares son limitados" de la
  solicitud quedan como están. Los dos se revisaron el 22/12 y se dejaron a
  propósito: el h1 promete un resultado y la escasez es escasez, pero es la
  decisión tomada.
- **El precio está en la página.** `$120.000` + `$30.000`, en la sección
  "Qué sucede al terminar los 30 días". Esconderlo hasta el final convierte
  mejor una vez y peor siempre: el que se entera después se siente estafado.
- **Nada de "módulos" ni de "plan".** Son *mini apps*, y el precio es uno solo
  con todo adentro. La maqueta original decía "módulos" en seis lugares.
- **Sin prueba social inventada.** No hay testimonios ni cantidades de
  clientes. Lo que reemplaza a la prueba social es la firma: te atiende quien
  lo hizo, que es verificable.
- **El simulador pregunta una sola vez.** Las mini apps se eligen en el panel
  y el formulario no vuelve a preguntarlas: las refleja abajo y las manda con
  la solicitud.

El texto vive todo en `public/lab.html`. No hay copias en ningún otro
lado.

---

## Verificado

- Build OK y 63/63 asserts.
- **0 fallos de contraste AA** componiendo los alphas, en los 148 nodos de
  texto, a 1280 y a 375.
- Sin desborde horizontal a 375 ni a 1280.
- El simulador: 12 → 10 → 8 → 7 pantallas y vuelta, igual que la landing.
- El formulario, ejercitado por JS: las cinco validaciones, el envío con el
  payload completo, el normalizado del teléfono (`011 15 6945-6863` →
  `5491169456863`), la pantalla de confirmación y la caída del servidor con
  la salida por WhatsApp.
- El mensaje que se abre en WhatsApp, armado con los datos cargados.

## Sin probar todavía

- **El endpoint contra Vercel de verdad.** En local no corre; la lógica está
  verificada con el fetch stubeado. La primera inscripción real es la prueba.
- **La tabla**, hasta que corras el SQL.
- **Los 30 días de punta a punta**, que implican crear una cuenta en
  producción.

---

## Auditoría del circuito (24/12/2026)

Se recorrió el camino entero —formulario → endpoint → Supabase → mail →
WhatsApp → `?p=primeros` → alta → 30 días → panel— buscando los puntos donde
algo falla **sin avisar**. Aparecieron cinco; los cinco están arreglados.

### 1. El link de invitación se perdía si la persona miraba el sitio primero

`captureAcquisitionFromUrl` guardaba el primer origen de la sesión y no lo
pisaba nunca (*first-touch attribution*). Si el invitado entraba a
anmahub.com antes de abrir la invitación —en la misma pestaña— quedaba
grabado `directo`, y al llegar después a `/app/registro?p=primeros` la marca
del programa **se descartaba**: creaba la cuenta con 7 días en vez de 30, sin
un solo error en ninguna parte. Se notaba tres semanas más tarde, cuando se
le cortaba la prueba a alguien a quien se le prometió un mes.

El first touch es atribución: saber de dónde vino. El programa es otra cosa:
es lo que la persona **recibe**. Ahora el programa pisa al first touch, y
solo el programa.

### 2. Dos lectores y un borrado: el alta con Google perdía los 30 días

Después de volver de Google, dos lugares necesitaban la misma marca guardada:
`AuthContext`, para saber cuántos días dar, y `Bienvenida`, para pegarle el
canal al workspace. El segundo la leía con `consumeAcquisitionAfterOAuth`,
que **borraba al leer**. El que llegaba tarde se quedaba sin nada y el
invitado entraba con 7 días. Cuál llegaba primero dependía del orden en que
resolvían dos promesas: andaba o no andaba según el día.

Ahora leer no borra (`peekAcquisitionAfterOAuth`) y el borrado es un paso
aparte, al final del que escribe. Además los dos calculan los días con la
misma función, así que no importa cuál escriba último.

### 3. El endpoint público podía quemar la cuota de mails

`/api/testing-signup` no tiene token: es una página estática llamando desde
el navegador de alguien sin cuenta. El CORS **no lo protege**: el header
impide que otra página lea la respuesta, no impide la llamada — un script con
`curl` ni lo mira. Lo caro no es la tabla, es EmailJS: 200 mails por mes
compartidos con todo lo demás que manda la app, avisos de pago incluidos.

Ahora: tope de 5 inscripciones por IP cada 24h (contado en la misma tabla, con
un hash de la IP, no la IP) y **cero mails en las repetidas**. Si alguien
vuelve a mandar el formulario con el mismo mail, queda como que ya está en la
lista y no sale otro aviso.

### 4. Reintentar después de una caída mostraba que había fallado

Si el servidor fallaba y la persona volvía a mandar, el segundo intento
funcionaba pero la pantalla seguía diciendo *"No pude registrar la
solicitud"*. El bloque de éxito no reponía su texto.

### 5. Un teléfono de un dígito de menos pasaba por el servidor

El largo mínimo era 12 y `549` + 10 dígitos son 13. Los dos lados lo piden
igual ahora, y hay un assert que los compara: si alguien cambia uno solo, el
test falla.

### Además

- **`SUPABASE_CHANNEL_TRACKING.sql` tenía una mina**: la versión vieja del
  trigger con `NEW.owner_id`, la que rompió las altas el 27/06. El archivo
  sigue en la raíz con un nombre que invita a correrlo. Ahora tiene un cartel
  arriba que dice que no se corre y cuál es el bueno.
- **La barra de "días restantes" de Mi cuenta dividía por 7 a mano**: la de
  alguien del programa se veía llena 23 días seguidos. Ahora usa los días que
  le tocan a esa cuenta.
- **El aviso del último día no salía nunca**: pedía `daysLeft === 0 && active`
  y `active` es `daysLeft > 0`. Nunca podían darse las dos. Ahora sale el día
  que de verdad es el último.
- **`npm run test:programa`**: 26 asserts sobre esto. Comprobé que fallan con
  el código anterior: no son decoración.

### Lo que no pude verificar desde acá

- **Que el trigger bueno esté aplicado en producción.** Si no lo está, el
  panel va a mostrar a los del programa como pruebas de 7 días y los va a dar
  por vencidos el día 8, aunque la app les respete los 30. Para chequearlo:

  ```sql
  SELECT prosrc LIKE '%NEW.owner_id%' AS esta_la_version_rota
    FROM pg_proc WHERE proname = 'copy_acquisition_from_user_metadata';
  ```

  Si da `true`, correr `supabase/migrations/20260627_fix_acquisition_trigger_owner_id.sql`.
- **El endpoint contra Vercel de verdad** y **la tabla**, hasta que corras el SQL.
