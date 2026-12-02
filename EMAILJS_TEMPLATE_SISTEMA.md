# EmailJS — el template del sistema

## El problema

El mail de "Nuevo registro en ANMA Hub" llega con el **asunto correcto** y el
**cuerpo del mail de presupuestos**:

> Adjunto encontrás el detalle de tu presupuesto.
> Para guardarlo como PDF: abrí este mail en tu navegador → Archivo → Imprimir…

El código manda bien las variables. El problema está en el template de EmailJS:
tiene el texto del presupuesto **escrito a mano en el cuerpo**, en lugar de usar
`{{body}}`. Por eso el asunto, que sí es variable, sale bien, y el cuerpo sale
siempre igual.

Es la misma pendiente anotada en septiembre. Se arregla en el panel de EmailJS,
no en el código.

## Por qué un solo template

El plan gratuito de EmailJS permite **un template**. Ese template lo usan las
tres funciones de `src/lib/systemEmail.js`:

| Función | Para quién | Cuándo |
|---|---|---|
| `notifyAdminSignup` | Ana | Alguien se registra |
| `notifyUserWelcome` | El usuario | Se registra |
| `notifyUserTrial` | El usuario | Faltan 2 días / vence / venció |

Por eso **no puede tener nada escrito a mano**: todo el contenido viaja en las
variables `{{subject}}`, `{{headline}}`, `{{body}}` y `{{cta_url}}`.

## Cuál plantilla es cuál

La cuenta tiene dos, y el plan free no deja crear más. **Cada una tiene su
trabajo y no se mezclan.**

| Plantilla | ID | Para qué | ¿Tocar? |
|---|---|---|---|
| **Auto-Reply** | `template_tzjlpki` | Los presupuestos que Ana manda a **sus** clientes desde la app (`cfg.ejsTemplateId`) | **No.** Si se toca, se rompe el envío de presupuestos |
| **Sistema ANMA** | `template_qsu9pjf` | Los 9 mails del sistema: bienvenida, avisos de prueba y de cobro | Sí, es esta |

**La causa del mail roto era justamente esa confusión:** la variable
`VITE_EMAILJS_SYS_TPL` de Vercel apuntaba a Auto-Reply, así que los avisos del
sistema salían con el cuerpo del presupuesto.

## Cómo arreglarlo

1. Entrá a `dashboard.emailjs.com` → **Email Templates** → el template del
   sistema (el ID que está en Vercel como `VITE_EMAILJS_SYS_TPL`).
2. En **Settings** del template:
   - **To Email:** `{{to_email}}`
   - **Subject:** `{{subject}}`
3. En **Content**, pasá al editor de código (`</>`) y reemplazá **todo** por el
   bloque de abajo.
4. Guardá y mandá un registro de prueba.

### El contenido

`white-space: pre-line` es lo que importa: el `body` viene con saltos de línea
simples, y sin eso Gmail los come y queda todo en un párrafo.

```html
<div style="margin:0;padding:24px 16px;background:#F5EFE4;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #DECDFC;border-radius:14px;overflow:hidden;">

    <div style="padding:22px 26px 0;">
      <div style="font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#652BDF;">
        ANMA Hub
      </div>
    </div>

    <div style="padding:14px 26px 0;">
      <h1 style="margin:0;font-size:22px;line-height:1.25;color:#2B0A60;font-weight:800;">
        {{headline}}
      </h1>
    </div>

    <div style="padding:14px 26px 4px;font-size:15px;line-height:1.65;color:#574A6B;white-space:pre-line;">{{body}}</div>

    <div style="padding:18px 26px 26px;">
      <a href="{{cta_url}}"
         style="display:inline-block;background:#0B7D59;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:9px;">
        Entrar a ANMA Hub
      </a>
    </div>

    <div style="padding:16px 26px;border-top:1px solid #DECDFC;background:#FBF8F2;font-size:12.5px;line-height:1.6;color:#6E6383;">
      ANMA Hub · <a href="https://anmahub.com" style="color:#4718AE;text-decoration:none;">anmahub.com</a><br>
      Si no esperabas este mail, respondelo y lo vemos.
    </div>

  </div>
</div>
```

## Cómo verificar que quedó bien

Registrate con una dirección de prueba y mirá los dos mails:

| Mail | Tiene que decir |
|---|---|
| El tuyo | "Negocio: … / Email: … / Registrado vía: … / Fecha: …", cada dato en su línea |
| El del usuario | "Tu cuenta ya está lista", con los 7 días y la aclaración de que no se cobra nada |

Si el cuerpo sigue siendo el del presupuesto, el reemplazo del Content no se
guardó. Si sale todo en un párrafo sin saltos, falta el `white-space: pre-line`.

## El paso que falta en Vercel

Editar la plantilla no alcanza: hay que apuntarle.

Vercel → el proyecto → **Settings → Environment Variables** →
`VITE_EMAILJS_SYS_TPL` → valor **`template_qsu9pjf`** → Save → **Redeploy**
(Deployments → el último → ⋯ → Redeploy).

Sin el redeploy no toma el cambio: es una variable de build.

## El límite del plan free

200 mails por mes, compartidos entre todo. Cada usuario consume hasta 9 en su
ciclo completo (bienvenida, 3 de prueba, 5 de cobro), más los presupuestos que
Ana manda a sus clientes desde la misma cuenta.

Con 20 usuarios activos el cupo queda justo. El contador está arriba a la
izquierda en el panel de EmailJS.

## La variable de la agenda

El mail de bienvenida incluye el link para agendar la demo, que sale de la env
var `VITE_BOOKING_URL` en Vercel. **Si no está seteada, el mail no muestra
ningún link**: en su lugar dice "respondeme este mail y coordinamos". No se
rompe nada, pero se pierde el click.

Cómo crear la página de reservas, en Google Calendar:

1. Google Calendar → **Crear** → **Página de reservas**.
2. Duración: 30 minutos. Título: algo como "Configuramos tu ANMA Hub".
3. Definí los días y las horas en que querés recibir llamadas.
4. Guardá y copiá el link de la página.
5. Pegalo en Vercel → Settings → Environment Variables → `VITE_BOOKING_URL`,
   y redeploy.

### Qué poner en "Descripción"

Ese campo aparece en dos lugares: en la página donde eligen el horario y en el
mail de confirmación que les llega después. Es el último lugar donde se puede
perder una reserva, así que conviene que haga dos cosas: decir qué pasa en esos
30 minutos, y sacar la excusa de "no tengo nada preparado".

**Título de la página:** Configuramos tu ANMA Hub · 30 minutos

**Descripción:**

> Media hora para dejar tu negocio cargado y andando.
>
> No hace falta que prepares nada. Traé tu lista de precios como la tengas
> —una planilla, una foto del cuaderno, un audio— y la cargamos durante la
> llamada. Salís con tus productos, tus clientes y tus dos listas de precios
> funcionando, no con una lista de cosas por configurar.
>
> Si en vez de una configuración tenés una duda puntual, este mismo horario
> sirve: lo charlamos y listo.
>
> Nos vemos por videollamada. Ana — ANMA Hub

Lo que hace que funcione es el paréntesis del medio. "Una planilla, una foto del
cuaderno, un audio" le dice a la persona dos cosas al mismo tiempo: que no
necesita ordenar nada antes, y que conocés cómo se trabaja de verdad en un
comercio. Es el detalle que separa una invitación genérica de una que parece
escrita para ella.

**En "Formulario de reserva"**, dejá el nombre y el mail, y sumá un campo
opcional: *"¿Qué vendés? (una línea alcanza)"*. Con eso llegás a la llamada
sabiendo el rubro, y podés tener las categorías listas antes de empezar.

La página de reservas es gratis en una cuenta personal de Google, con el límite
de **una sola página** — que alcanza para esto. Quien reserva no necesita tener
cuenta de Google: entra, pone su nombre y su mail, y el turno te cae en el
calendario. Los recordatorios automáticos por mail y el cobro al reservar sí
son funciones pagas, pero no hacen falta acá.

---

## El mail de bienvenida sale solo, una hora después

Está en `api/_welcome.js`. El texto se edita ahí y en ningún otro lado.

Sale desde el servidor, no desde el navegador: así llega aunque la persona
cierre la pestaña apenas se registra. Y espera una hora a propósito — un mail
que llega en el mismo segundo en que apretaste "crear cuenta" se lee como
automático.

**Quién lo dispara, hoy:** `api/cron-daily.js`, que ya corre todos los días a
las 8 de la mañana (hora de Argentina). O sea que por ahora el mail sale a la
mañana siguiente, no a la hora.

**Para que salga de verdad a la hora** hace falta una corrida por hora, y en
el plan Hobby de Vercel eso no se puede: los crons admiten una sola corrida
diaria y un `0 * * * *` **hace fallar el deploy**.

Hay dos salidas. La recomendada es la segunda.

**Vercel Schedules** (el reemplazo de los crons) sí permite cada 15 minutos en
Hobby, pero está en beta y migrar obliga a sacar el bloque `crons`, que es el
que hoy vence los trials y manda los avisos. **No conviene**: se arriesga lo
que funciona para ganar unas horas.

**Supabase pg_cron.** Dispara el endpoint desde afuera, cada hora, sin tocar
nada de Vercel. Es gratis, no es beta, y si falla no se cae nada más.

1. Supabase → Database → Extensions → activá **`pg_cron`** y **`pg_net`**.
2. SQL Editor, reemplazando `TU_CRON_SECRET` por el valor que tenés en Vercel:

```sql
select cron.schedule(
  'anma-bienvenidas',
  '0 * * * *',
  $$
  select net.http_get(
    url     := 'https://anmahub.com/api/cron-welcome',
    headers := '{"Authorization": "Bearer TU_CRON_SECRET"}'::jsonb
  );
  $$
);
```

Para ver si corre: `select * from cron.job_run_details order by start_time desc limit 10;`
Para sacarlo: `select cron.unschedule('anma-bienvenidas');`

**Si preferís no agregar nada**, no pasa nada grave: el cron diario ya lo
cubre y el mail sale a la mañana siguiente. Lo único que se pierde es que
alguien que se registra a las 10 de la mañana recibe el saludo al otro día.

Esté o no el cron horario, **ningún registro se pierde**: el diario levanta
todo lo que haya quedado pendiente, y la columna `welcome_sent_at` evita que
se mande dos veces.
