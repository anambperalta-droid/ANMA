# Handoff 11/12/2026 · desglose de mini apps por necesidad

Resumen para abrir un chat nuevo. El foco que pidió Ana: **desglosar ANMA Hub
en mini apps según la necesidad del usuario.**

---

## Estado del repo

`C:\Users\anamb\Downloads\ANMA\anma-app` · `anambperalta-droid/ANMA` · main en
`996b207`, todo pusheado y deployado.

Última sesión (05/12): canal **directorio** en el clasificador de adquisición
(`src/lib/acquisitionTracking.js`) y `DIRECTORIOS_SOFTWARE.md`, el kit para
cargar los cinco directorios de software.

**Sin cerrar:** el alta de prueba se hizo, pero nunca se confirmó que el mail de
bienvenida haya llegado. Se dispara con:

```
curl.exe -s -H "Authorization: Bearer TU_CRON_SECRET" https://anmahub.com/api/cron-welcome
```

Tiene que devolver `enviados` con el mail adentro. Si no se miró, igual salió
solo con el cron de las 08:00 (`api/cron-daily.js` llama a la bienvenida como
red). Queda borrar el workspace de prueba desde Supabase → Authentication →
Users: `workspaces.id` es el `auth.users.id` y lo demás cae por cascada.

---

## El foco: mini apps por necesidad

### La pregunta que hay que contestar primero

Hay **dos ejes distintos** para partir el producto, y hasta hoy se mezclaron:

| Eje | Qué separa | Para qué sirve |
|---|---|---|
| **Precio** (tiers Basic / Inter / Premium) | Cuánto pagás | Monetizar, generar upgrades |
| **Necesidad** (mini apps) | Qué usás | Que la primera pantalla no abrume |

El trabajo de septiembre y octubre fue sobre el **eje precio**. Lo que Ana pide
ahora es el **eje necesidad**, que es otra cosa: un comercio que solo quiere
controlar stock no tiene por qué ver Logística, Compras y Mensajes WA el primer
día. **Decidir cuál de los dos manda es la primera decisión de la sesión**, y
conviene no empezar a tocar código antes de eso.

### Lo que la app tiene hoy

Trece pantallas en cuatro grupos de sidebar (`src/components/layout/Sidebar.jsx`,
`NAV_GROUPS`):

- **Ventas** (no colapsable): Dashboard, Nuevo pedido, Clientes
- **Inventario**: Productos, Insumos, Proveedores, Compras
- **Operaciones**: Logística, Mensajes WA
- **Herramientas** (solo owner): Configuración, Importador, Guía de uso

### Las tres piezas que ya existen y sirven de base

1. **El rubro y el tipo de venta ya se preguntan en el onboarding.**
   `src/lib/rubros.js` tiene `RUBROS` (indumentaria, tecnología, decoración,
   almacén) y `TIPOS_VENTA` (minorista, mayorista, ambos). Hoy eso solo siembra
   categorías de productos. **Es el dato que una mini app necesitaría, y ya está
   capturado.**
2. **El patrón de ocultar ya está resuelto.** `<Guard perm="...">` + `can(perm)`
   del AuthContext, que es lo que hoy esconde pantallas por rol. Sirve tal cual
   como plantilla, sin reinventar nada.
3. **La sidebar ya agrupa y colapsa.** Los grupos tienen `collapsible` y
   `defaultOpen`: el esqueleto de "mostrar poco al principio" existe.

### Lo que NO existe (verificado el 11/12)

- No hay `src/lib/tiers.js`, ni `useTier()`, ni `hasFeature()`, ni `atLimit()`.
- No hay columna `feature_tier` en `workspaces`. Sí hay `plan` (asientos:
  solo/equipo/pro/unlimited) y `subscription_status`: **`plan` es de asientos, no
  de features, y no hay que reutilizarla para esto.**
- El mapeo de tiers que produjo el agente Plan en octubre
  (`scratchpad/anma-hub-tier-mapping.md`) **ya no está**: el scratchpad se limpió.
  Sus conclusiones útiles están abajo; el resto hay que re-derivarlo si se lo
  necesita.

### Lo que quedó aprendido de octubre y sigue valiendo

- **El 80% de lo que sería el nivel intermedio ya está construido**: Insumos,
  Proveedores, Importador, precios por canal, historial completo, KPIs con
  deltas. El trabajo es gatear, no construir.
- **Solo tres features eran gaps reales**: watermark "Hecho con ANMA" en el PDF
  del nivel básico, recordatorios automáticos de cobro, y envío bulk de
  WhatsApp.
- **Postergados por falta de demanda**: múltiples workspaces y dominio propio.
- **Criterio que se ratificó**: lo que no corresponde se muestra con candado, no
  se esconde. Un candado es publicidad interna; una pantalla que no existe no
  vende nada.

### Por dónde entrar al código

- `src/components/layout/Sidebar.jsx` — `NAV_GROUPS`, el árbol a partir
- `src/lib/rubros.js` — rubro y tipo de venta, el dato de entrada
- `src/context/AuthContext.jsx` — `can()` y `<Guard>`, el patrón a copiar
- `src/components/pages/Onboarding.jsx` — dónde se elige el perfil
- `src/components/pages/Config.jsx` — dónde se cambiaría después

---

## Contexto que no se negocia

- Ana no tiene redes sociales para ANMA y no las va a desarrollar, tampoco
  publicar en LinkedIn.
- El precio es decisión cerrada: $120.000 de ingreso, $30.000 por mes.
- Voz rioplatense cálida y profesional, sin jerga. **Sin emojis en la app.**
- Lo que la interfaz afirma tiene que poder comprobarse.
- **No migrar a Tailwind.** Hay design system con tokens propios.
- ANMA no factura ante ARCA, y eso se dice de frente.
- El service worker cachea: "no veo los cambios" suele ser caché, no un deploy
  fallido.
- Al sumar plata, siempre `totalFinal || total`.

---

## El frente abierto de fondo

Tráfico y consultas casi nulos. El diagnóstico está en
`HANDOFF_GEO_DIFUSION_NOV2026.md` y el plan de captación en
`LEADS_Y_MENSAJES.md`. Próximo paso de ese plan, independiente de las mini apps:
cargar los cinco directorios con `DIRECTORIOS_SOFTWARE.md` en la mano (son dos
formularios, no cinco) y salir al distrito de Avellaneda.
