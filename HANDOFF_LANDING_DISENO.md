# Handoff — Rediseño de la landing de ANMA Hub

**Fecha:** 12/12/2026 · **Último commit:** `e5b7e4a` en `main`, pusheado.
**Foco del próximo chat:** que la landing **atraiga más**. Diseño, no contenido nuevo.

---

## Dónde está todo

| Qué | Dónde |
|---|---|
| La landing | `index.html` en la raíz (~2.250 líneas, CRLF). Es un archivo único: HTML + CSS + JS adentro. |
| La app | `/app`, React + Vite, en `src/`. **No se toca en este foco.** |
| Fuente de verdad de las mini apps | `src/lib/modulos.js` |
| Rubros válidos (son 4) | `src/lib/rubros.js` |
| Fotos del celu | `scripts/montar-celus.cjs` → `public/screens/` |
| Demo interactivo | `public/demo.html` |
| Artículos y guías | `public/recursos/` (20 HTML) |

`public/landing.html` **no** es la landing: es un stub de 264 bytes.

---

## Cómo está armada hoy (orden real)

| # | Sección | Título | Fondo |
|---|---|---|---|
| 1 | `#top` | *La app de gestión que arranca con lo que necesitás* | lila |
| 2 | `#como-funciona` | Cómo se ve tu día con ANMA Hub | crema |
| 3 | `#adentro` | Todo lo que necesitás en una sola pantalla | **oscuro** |
| 4 | `#bolsillo` | La misma app, desde el celu | crema |
| 5 | *(sin id)* | De trabajar a los saltos, a decidir con datos | crema |
| 6 | `#para-quien` | No a todos les hace falta lo mismo | crema |
| 7 | *(sin id)* | Menos planillas y vueltas, más tiempo… | crema |
| 8 | `#pricing` | (el precio) | **violeta 950** |
| 9 | `#faq` | Tus dudas, resueltas | crema |
| 10 | `#contact` | (CTA final) | **violeta 900** |

### Lo que se hizo hoy (ya está arriba)

- **`#bolsillo`:** eran **tres fotos de la misma mano** con distinta pantalla — se leía como un error de armado. Ahora hay **una sola mano** y la pantalla rota; los epígrafes son los controles. Pesa 126 KB contra 184 KB.
- **`#para-quien`:** se rehízo **tres veces**. Las dos primeras eran la misma idea repintada, con el **menú de la app** al costado. Ahora: bloque oscuro con el número de pantallas en grande y las pantallas como fichas que se van al apagar una mini app (12 → 9 → 7). Sin menú.

---

## Lo que encontré y **no** está resuelto

Son los candidatos reales para "más atracción". No los toqué porque exceden lo que Ana pidió hoy.

1. **Ritmo monótono.** Cinco secciones de fondo crema seguidas (4 a 7, más la 9). Sólo tres bloques rompen con oscuro. La página se lee plana de arriba abajo aunque cada sección esté bien.
2. **El CTA habla de cinco formas distintas.** Ocho botones con cinco textos: *Empezar a gestionar gratis* (×4), *Probar gratis*, *Probalo gratis — sin tarjeta de crédito*, *Probalo con tus datos*, *Ver planes*. Es el lugar donde más cuesta la inconsistencia.
3. **El h1 describe, no engancha.** *"La app de gestión que arranca con lo que necesitás"*. Y el lead mete **dos ideas** que pelean entre sí: las mini apps y la inteligencia comercial.
4. **No hay prueba social arriba.** Los testimonios pasaron a "escenas" en agosto. Arriba del pliegue no hay nada que diga que esto lo usa alguien.
5. **Dos secciones sin identidad** (5 y 7): no tienen `id` ni jerarquía propia, son bandas de relleno entre piezas fuertes.
6. **Son 10 secciones.** Puede que sobre alguna.

**Dato medido** (palabras por 100px de alto): `#adentro` 17 · `#faq` 13 · `#top` 12,5 · `#pricing` 12,3 · `#para-quien` 9,9. Ninguna está hoy desbalanceada por texto; el problema es de **composición**, no de densidad.

---

## Reglas que NO se tocan

- **El precio es decisión cerrada:** $120.000 de entrada + $30.000/mes. No proponer planes, freemium ni niveles. **Las mini apps no son niveles de precio.**
- **Ana no tiene redes para ANMA y no las va a desarrollar.** Tampoco LinkedIn. No proponerlas ni como canal ni como ejemplo.
- **Nada de Tailwind. Nada de CDNs.** Hay design system con tokens en `:root`. Sprite de íconos propio y fuentes en `public/fonts`. CSP cerrado.
- **Tipografía:** Figtree en la landing. Fraunces es de la app; no mezclar.
- **Color por función:** violeta = marca; verde = **sólo** botones; amarillo = **sólo** sobre fondo oscuro. Sobre el crema los tintes claros dan 1,06:1 y **no delimitan**.
- **Tono rioplatense, cálido y profesional.** Sin jerga ("guita", "al vuelo", "al toque"). Sin emojis.
- **Lo que la interfaz afirma tiene que poder comprobarse.** (Ya pasó con "Cifrado E2E", que era falso y salió de los siete lugares donde estaba.)
- **ANMA no factura ante ARCA.** No prometerlo ni insinuarlo.
- **0 fallos AA.** Hay que mantenerlo y verificarlo.
- **Mobile first ya está terminado.** No rehacerlo desde cero.

---

## La lección cara de hoy

Ana rechazó **dos** versiones seguidas de la misma sección. La segunda tenía sombras, un tile oscuro y un marco de ventana — y su devolución fue *"es prácticamente lo mismo que hay ahora"*.

> **Cuando dice "parece parte de la app" o "quedó plano", el problema es la idea, no la paleta.**
> Hay que identificar qué **pieza** está prestada de la interfaz y **sacarla**, no pintarla.
> Si el segundo intento se parece al primero, cambiaste la pintura y no la idea.

Lo que destrabó: sacar el menú de navegación y reemplazarlo por una **cuenta que se mueve**. Demuestra lo mismo sin mostrar una interfaz.

Y lo plano casi siempre es: todo del mismo tamaño, bordes de 1px, cero contraste claro/oscuro. Lo arregla una pieza grande y oscura que ancle, sombras de verdad (`--sh-card` y `--sh-float`, que **ya existen** en `:root`) y un dato que se mueva.

---

## Trampas técnicas (perdí tiempo con todas)

1. **El service worker cachea.** "No veo los cambios" es caché, **no** deploy fallido. Incógnito o `unregister`. **Nunca** "borrar datos del sitio".
2. **`index.html` tiene 42 secuencias `\r\r\n`** (doble CR), **preexistentes** desde `83321c8`. Rompen cualquier match de varias líneas en Python. Hay que editar **línea por línea**, con `splitlines(keepends=True)` conservando el terminador de cada una. No los limpies: ensucian el diff entero.
3. **Medir contraste exige componer los fondos.** Si tomás `backgroundColor` del primer ancestro no transparente, los `rgba()` del bloque de precio dan **doce falsos fallos**. Hay que apilar las capas y componer el alpha.
4. **Un `linear-gradient` deja `background-color` en transparent.** Declarar también el color sólido: si no, el medidor lee el crema de atrás y, peor, el texto blanco quedaría ilegible si el degradé no pinta.
5. **`preview_start` no encuentra el `launch.json`** (busca en la carpeta de la sesión, no en el repo). Arrancar vite a mano: `npm run dev` y abrir `http://localhost:5174/`.
6. **Las capturas del panel del navegador vienen recortadas a la derecha.** Para juzgar layout, medir el DOM (`getBoundingClientRect`, `scrollWidth` vs `clientWidth`), no la captura.
7. **Los `%` de `.celu-pant`** son las constantes `CROP` y `S` de `scripts/montar-celus.cjs` en escala. Si se tocan allá, hay que tocarlos acá. El script los imprime al terminar.

---

## Antes de dar nada por terminado

```powershell
cd C:\Users\anamb\Downloads\ANMA\anma-app; npm run build; npm test
```

Y además, siempre:

- Barrido de contraste de **todos** los nodos de texto, componiendo alphas, en **cada estado** interactivo. Objetivo: 0 fallos.
- `scrollWidth === clientWidth` a 1280 **y** a 375 (sin desborde horizontal).
- Balance de tags del HTML.
- Los controles que hayas tocado, ejercitados por JS (no a ojo).
