# Programa "Los primeros" — anmahub.com/primeros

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
3. **Cuando alguien se anota**, te llega el mail. Le escribís por WhatsApp y le
   pasás `anmahub.com/app/registro?p=primeros` para que cree la cuenta.

Para mirar la lista:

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

El texto vive todo en `public/primeros.html`. No hay copias en ningún otro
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
