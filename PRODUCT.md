# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Dueños/as de negocios chicos en Argentina que trabajan con un equipo reducido: el/la dueño/a más 1–2 personas. Los operadores cargan pedidos, catálogo y atienden clientes; el/la dueño/a mira los números y toma decisiones comerciales. Muchas veces sin formación administrativa ni contador propio. Usan la app desde el celular y la computadora, a lo largo del día de trabajo real (atendiendo, vendiendo, comprando insumos).

## Product Purpose

ANMA Hub es un SaaS de gestión comercial para negocios pequeños: clientes, catálogo de productos, pedidos/presupuestos, ventas, proveedores, compras, insumos, logística y cobros, en un solo lugar. Existe para que un negocio chico opere ordenado y entienda su plata sin necesitar un sistema contable ni conocimiento técnico. El éxito es que el/la dueño/a entre, entienda al instante en qué está su negocio (quién le debe, qué reponer, cómo viene la caja) y actúe, y que el equipo cargue el día sin fricción.

## Positioning

Inteligencia comercial que se la mastica al usuario: no es una planilla que guarda datos, es una aliada que los interpreta y le dice qué hacer (quién le debe, qué cliente recuperar, qué reponer, cómo viene el cash flow). Y lo hace con la simpleza y la calidez de una herramienta cercana, no con la fricción de un ERP o un sistema contable. Esa combinación —poder analítico real presentado de forma simple y amable, en clave argentina— es lo que un competidor no copia fácil.

## Operating Context

- SPA React servida en `/app`; landing estática en `/` (anmahub.com).
- Offline-first: la fuente de verdad primaria es `localStorage` y se sincroniza a Supabase (`src/lib/sync.js`). Funciona sin conexión estable.
- Flujos centrales: alta de clientes y proveedores, catálogo, carga de pedidos/presupuestos, ventas, compras, insumos, logística, mensajes (WhatsApp/email), dashboard de métricas, y cobros reales en ARS vía MercadoPago CheckoutPro.
- Portales compartibles para cliente y proveedor (links). Presupuestos por email vía EmailJS.
- Roles de equipo: `owner` / `operator` / `viewer`.
- Multi-dispositivo (cel + compu), mismo workspace.

## Capabilities and Constraints

Capacidades confirmadas: gestión de clientes, proveedores, catálogo, pedidos/presupuestos (con estados y deducción de stock idempotente vía `stockDeducted`), ventas, compras, insumos, logística, mensajes, dashboard/métricas, cobros MercadoPago, portales cliente/proveedor, importador, y panel admin global (solo `ana.mbperalta@gmail.com`).

Constraints técnicas y de negocio (no negociables):
- Nada de Resend ni Telegram. Emails solo por Supabase Auth nativo (+ EmailJS para presupuestos).
- Vocabulario de roles: `owner` / `operator` / `viewer` (nunca `admin` ni `user`).
- Storage siempre vía `db()` / `dbW()` de `src/lib/storage.js` (aislamiento por userId); nunca `localStorage` crudo.
- Sin `dangerouslySetInnerHTML` para datos de APIs externas.
- Secrets (`MP_ACCESS_TOKEN`, `service_role`) solo server-side.
- Hub corre bajo `basename="/app"`: URLs a mano deben incluir `/app` explícito.

Infra compartida con ANMA Regalos: un solo proyecto Supabase, aislamiento por `allowed_sites: ['hub']`.

## Brand Commitments

- Nombre: ANMA Hub. Dominio: anmahub.com.
- Voz: cálida, cercana, empática — "un respiro para tu día a día", "tu aliada". Español rioplatense (vos/tenés), profesional, sin jerga ("guita", "al toque", "al vuelo" prohibidas). Nunca tono confrontativo, transaccional ni agresivo. Sin emojis dentro de la app.
- Tipografía: Fraunces (títulos) + Poppins (wordmark) + Inter (cuerpo). Nunca Inter 900.
- Marca blanca por JS + design system con tokens CSS (no Tailwind).
- El `demo.html` debe reflejar solo features reales, nada inventado.

## Evidence on Hand

- Producto en producción real (anmahub.com) con cobros reales en ARS.
- Modelo de negocio activo: trial 7 días → $120.000 ARS onboarding + $30.000/mes.
- Panel admin con métricas reales (MRR/churn/LTV/funnel) para la dueña.
- Sin testimonios ni números de clientes inventados: el trabajo futuro no debe fabricar testimonios, benchmarks ni cantidades de usuarios.

## Product Principles

1. **Entender antes que registrar.** Cada pantalla debe decir qué está pasando y qué hacer, no solo mostrar datos crudos.
2. **Simple a la vista, potente por dentro.** Poder analítico de verdad, presentado sin fricción de ERP.
3. **Cálida pero profesional.** Acompaña como aliada, nunca presiona ni asusta.
4. **Ordenada aunque falle la conexión.** Offline-first; el usuario nunca pierde lo que cargó.
5. **Aislamiento y confianza.** Datos de cada negocio separados y seguros por diseño.

## Accessibility & Inclusion

Uso intensivo en mobile y por personas sin formación técnica: prioridad a legibilidad, targets táctiles cómodos y contraste suficiente en modo claro y oscuro.
