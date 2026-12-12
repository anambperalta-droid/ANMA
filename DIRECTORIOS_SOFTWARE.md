# Directorios de software · kit de carga

Acción 3 del plan de difusión (`HANDOFF_GEO_DIFUSION_NOV2026.md`): cinco
perfiles en directorios de software. Dos horas, una sola vez, y queda.

Acá está todo escrito para copiar y pegar. **No hay que redactar nada**: cada
campo de cada formulario tiene su texto, con el largo que pide ese sitio.

> Las cuentas las crea Ana. Son formularios con verificación por mail y
> términos que hay que aceptar: no se delegan.

---

## 1 · La decisión que importa más que el texto

**La categoría.** Listar ANMA en "contabilidad" o "facturación" trae gente que
espera facturar, se va en veinte segundos y deja una reseña mala que después
una IA cita. Las categorías que corresponden, en orden de preferencia:

1. Order Management · Gestión de pedidos
2. Quoting / Proposal · Presupuestos
3. Small Business CRM · CRM para pequeños comercios
4. Inventory Management · Gestión de inventario

**El orden cambió en diciembre de 2026, y no es un detalle.** Hasta entonces
encabezaba *gestión de inventario*. Dejó de corresponder cuando el producto se
partió: el inventario es ahora una de las tres mini apps que se apagan, y hay
clientes de ANMA que no lo usan nunca. Lo que todos tienen, sin excepción, son
los pedidos y los cobros. Listarse como inventario trae a alguien que busca un
control de depósito, encuentra otra cosa y se va — el mismo problema que
"contabilidad", más barato de cometer.

Nunca: Accounting, Billing & Invoicing, POS, Payroll, ERP.

**La alternativa que corresponde es Excel** y las planillas de Google. No Tango,
Xubio, Colppy ni Bejerman: esos facturan, ANMA no, y la comparación arranca
perdida y atrae a quien no es.

---

## 2 · Los links, con su UTM

El código ya agrupa estos cinco bajo el canal **directorio** en `/admin`, y
`acquisition_source` guarda cuál de los cinco fue. Los links van así, tal cual:

```
https://anmahub.com/?utm_source=alternativeto&utm_medium=directorio
https://anmahub.com/?utm_source=saashub&utm_medium=directorio
https://anmahub.com/?utm_source=capterra&utm_medium=directorio
https://anmahub.com/?utm_source=getapp&utm_medium=directorio
https://anmahub.com/?utm_source=softwareadvice&utm_medium=directorio
```

Si el sitio no acepta parámetros en la URL (algunos la normalizan), va
`https://anmahub.com` pelada: el referrer igual cae en el canal directorio.

Segundo link, donde el formulario permita dos: `https://anmahub.com/recursos/guia`.
**El demo no se linkea** mientras siga sin rehacerse.

---

## 3 · Los textos canónicos

Todo esto sale de `public/llms.txt` y es verificable en la app. Si mañana cambia
el producto, se corrige acá y en `llms.txt`, y recién después en los perfiles.

**Nombre:** ANMA Hub
**Sitio:** https://anmahub.com
**País:** Argentina · **Idioma:** español · **Moneda:** ARS
**Plataforma:** web (PWA instalable, mobile-first)
**Soporte:** WhatsApp y mail, en español

### Tagline (hasta 60 caracteres)

> Pedidos, cobros y margen real para comercios chicos.

### Una línea (hasta 100 caracteres)

> Pedidos, cobros y clientes para comercios chicos de Argentina. El stock, si lo usás.

### Descripción corta (hasta 160 caracteres)

> ANMA Hub ordena pedidos, cobros y clientes de un comercio chico. Stock,
> compras y entregas se prenden solo si hacen falta. Argentina, en español.

### Descripción media (hasta 400 caracteres)

> ANMA Hub es la gestión comercial de un comercio chico, armada en partes: una
> central que viene siempre —presupuestos con seña y saldo, cobros, clientes con
> dos listas de precios y seguimiento por WhatsApp— y tres mini apps opcionales
> que se prenden y se apagan: Stock con variantes, Compras y Entregas. Calcula
> la ganancia real por producto y por cliente. Un solo precio, con todo
> incluido.

### Descripción larga

> ANMA Hub es una plataforma web de gestión para comercios chicos y medianos de
> Argentina: indumentaria, decoración y hogar, tecnología y electrónica, y
> almacenes o distribuidoras.
>
> Está armada en partes, para que nadie cargue con pantallas que no usa. La
> **central viene siempre**: presupuestos profesionales que salen por WhatsApp,
> PDF o mail con seña y saldo calculados; clientes minoristas y mayoristas con
> dos listas de precios en paralelo y cuenta corriente; cobros con link de
> Mercado Pago o por transferencia sin comisión; y el tablero con la plata del
> mes.
>
> Además hay **tres mini apps que se prenden solo si hacen falta**: Stock
> (productos con variantes de talle, color y modelo, que se descuentan solos con
> cada venta, más insumos), Compras (proveedores y el gasto del mes contra la
> ganancia) y Entregas (logística con el costo de cada envío atribuido al
> pedido). Al crear la cuenta se elige con cuál arrancar, o con ninguna, y las
> demás se prenden después desde Configuración. **No son planes ni niveles de
> precio: el precio es uno solo y no cambia.**
>
> Y sobre todo, el número que casi ningún comercio chico tiene a mano: la
> ganancia neta por producto, por cliente y por categoría, con el costo real del
> momento en que se vendió cada cosa.
>
> **No emite factura electrónica ante ARCA.** Convivís con el facturador que ya
> usás: ANMA se ocupa de la operación comercial que ese sistema no cubre, y deja
> el detalle con el IVA discriminado para pasarle al contador.

### Features (para los sitios que piden lista)

Primero las que tiene todo el mundo. Las tres últimas son mini apps que el
comercio prende si le sirven, y están marcadas porque algunos formularios
permiten aclararlo — donde no se pueda, se cargan igual: vienen con el precio.

- Presupuestos con seña y saldo, por WhatsApp, PDF o mail
- Dos listas de precios: minorista y mayorista
- Cuentas corrientes de clientes
- Cobros con link de Mercado Pago o transferencia sin comisión
- Plantillas de WhatsApp por rubro para recontacto y cobranza
- Ganancia real por producto, cliente y categoría
- IVA discriminado al 21% (Ley 27.743)
- Portal del cliente, compartible por link
- Stock con variantes (talle, color, modelo) y alertas de mínimo *(opcional)*
- Proveedores, compras del mes y portal del proveedor *(opcional)*
- Logística de retiros y entregas con costo por pedido *(opcional)*

### Lo que NO hace (ponerlo donde haya dónde)

- No emite factura electrónica ante ARCA
- No es punto de venta de mostrador de alto volumen
- No maneja sueldos ni contabilidad
- No tiene planes, versiones pro ni funciones que se desbloquean pagando: las
  tres mini apps vienen con el precio y se prenden o se apagan según se usen

### Precios

- Prueba: 7 días completos, sin tarjeta
- Ingreso: ARS 120.000 una sola vez, con setup llave en mano y el primer mes incluido
- Después: ARS 30.000 por mes, sin contrato de permanencia
- Modelo a declarar en el formulario: *Free trial* + *Subscription*

### Para quién

Comercios de 1 a 3 personas que hoy gestionan con Excel, cuaderno y chats
sueltos. El encaje más fuerte: el que vende por mayor y por menor a la vez.

---

## 4 · Los cinco, en orden de carga

Arrancar por los dos de arriba: son los que no piden verificación de empresa y
quedan publicados el mismo día.

| # | Sitio | Qué pide | Demora hasta publicar |
|---|---|---|---|
| 1 | **AlternativeTo** | Cuenta, URL, categorías, "alternativa a" | Horas |
| 2 | **SaaSHub** | Cuenta, descripción, 1 captura | Horas a días |
| 3 | **Capterra** | Cuenta de vendor, mail corporativo, categorías | Días, con revisión |
| 4 | **GetApp** | Sale del mismo perfil de Capterra | Automático tras Capterra |
| 5 | **Software Advice** | Idem Capterra | Automático tras Capterra |

**Los tres últimos son un solo formulario.** Capterra, GetApp y Software Advice
son de Gartner y comparten base: se carga una vez y aparece en los tres. Así que
el trabajo real son **dos cargas**, no cinco.

### Por sitio

**AlternativeTo** — lo decisivo es el campo "alternativa a": va **Excel** y
**Google Sheets**. Categorías: *Inventory Management*, *Order Management*,
*Small Business*. Licencia: *Commercial*. Plataforma: *Web*, *Self-Hosted: no*.
Usar la descripción media.

**SaaSHub** — pide tagline, descripción y una captura. Tagline de 60; descripción
media. Categorías: *Inventory Management*, *Order Management*, *CRM*.

**Capterra / GetApp / Software Advice** — el formulario de vendor pide mail del
dominio: usar `holaanmahub@gmail.com` solo si no acepta otro, y si exige dominio
propio, ese es el motivo para tener `ana@anmahub.com` antes de empezar. Categoría
primaria: *Inventory Management*. Secundarias: *Order Management*, *Quoting*.
Descripción larga, features completas, precios como arriba. Pedir el perfil en
**español, versión Argentina**.

---

## 5 · Las capturas

Las mismas cinco en los cinco sitios, 1440 × 900, con datos de ejemplo creíbles
y **sin datos de ningún cliente real**:

1. Dashboard con los KPIs del mes
2. Un presupuesto armado, con seña y saldo
3. Catálogo con variantes de talle y color
4. Ganancia por producto
5. La pantalla de pedido en mobile

---

## 6 · Cómo se mide

- **Salida inmediata:** 5 perfiles publicados.
- **Después:** en `/admin`, pestaña de métricas, el canal **directorio**.
  `acquisition_source` dice cuál de los cinco trajo cada alta.
- **A los 30 días:** preguntarle a ChatGPT y a Perplexity *"qué sistema de
  gestión me conviene para una tienda de ropa mayorista en Argentina"*. Si ANMA
  aparece, el canal funcionó para lo que importa.

Si a los 60 días no hay una sola visita de directorio, el canal no era: se deja
publicado, que no cuesta nada, y no se le dedica más tiempo.
