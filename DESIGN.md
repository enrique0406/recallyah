# DESIGN.md — Dirección de diseño/producto de Recallyah

> Propuesta de solo-lectura. **No se implementó nada.** Es para revisar juntos y decidir qué aplicar.
> Fecha: 2026-06-10 · Complementa a [`AUDIT.md`](./AUDIT.md).
> Norte fijo (no se cuestiona): **simple, rápido, divertido, diferenciador.**

## Tesis de posicionamiento
> *Tan simple como Streaks, tan satisfactoria como Habitica, abrumadora como ninguna de las dos.*

- **Streaks** → simple y elegante pero **fría**: completar no emociona.
- **Habitica** → recompensa mucho pero **abruma** con RPG.
- **Recallyah** → simplicidad radical **+ un golpe de dopamina** al completar, sin cargar mecánicas.

**El momento clave del producto = completar un hábito/tarea.** Todo lo demás sirve a ese instante.

---

## 1. Diagnóstico del estado actual

**La base es mejor de lo que parece — Recallyah ya está por delante de Streaks en el momento de completar.** El check (`shared/ui/CheckBox.tsx`) hoy hace tres cosas al palomear: dibuja el trazo del tick (`check-draw`, index.css:610), lanza una explosión de 6 partículas (`check-burst`, index.css:625) y suena un blip ascendente alegre 660→990Hz (`sound.ts:64`). Eso ya es más vivo que el llenado plano de Streaks. El problema no es que falte feedback, es que el feedback **está frío, disperso y desaprovechado**:

### Dónde se siente FRÍO
1. **La explosión es del color equivocado.** `.check.boom .check__burst` (index.css:628) y el relleno `.check.on` (index.css:466) usan `--accent`, que por defecto es **navy `#22334a`** (theme.ts:19). Un estallido navy sobre fondo blanco es **apagado** — no dispara dopamina. Existe `--done` (verde `#22c55e`, index.css:36), el color universal de "logro", pero el momento de logro **no lo usa**. Completar se ve igual de corporativo que cualquier botón.
2. **No hay háptica en el tap del check.** `navigator.vibrate` existe pero solo en swipe (`SwipeRow.tsx:13`) y en reorder long-press (`RoutineRow.tsx:48`). El gesto más importante de la app —palomear— **no vibra**. La háptica es la dopamina más barata que hay y está ausente justo donde más importa.
3. **La celebración vive en otra pantalla.** La recompensa "tipo Habitica" (la mascota gana puntos, `.pet-progress__arrows` con `pet-gain`, index.css:4469) ocurre en **Hábitos/PetZone**, no en **Rutinas**, que es donde el usuario realmente palomea. La acción y su pago emocional están **divorciados**: completás en una pantalla y la criatura crece en otra que quizá ni mirás.

### Dónde se siente PLANO
4. **Toda racha vale igual.** Completar el día 2 y el día 30 de una racha se ve y suena **idéntico**. No hay celebración de hito (7/30/100 días). El streak se muestra como número (`--streak` naranja) pero cruzar un umbral no se festeja — se pierde el mayor gancho emocional de una app de hábitos.
5. **El feedback está confinado a 26px.** Todo el "momento" pasa dentro del circulito del check (`width:26px`, index.css:452). La fila apenas tacha el texto. No hay ningún eco a nivel de tarjeta/pantalla que diga "lo lograste".
6. **"Completar todo" no es un evento.** Vaciar la lista del día —el clímax natural— no produce nada especial. No hay estado de "día completo", ni respiro, ni felicitación.

### Dónde se siente RECARGADO / CONFUSO (roza con la simplicidad)
7. **El asistente se auto-abre en cada entrada** (`ChatSheet.tsx:108`, ver AUDIT §4) y promete un chat que no conversa. Ruido en el primer momento.
8. **Tipografía sin carácter.** `system-ui` puro (index.css:91). Funcional pero genérica — la app no tiene "voz" tipográfica; se ve como un settings de iOS, no como un producto con personalidad.
9. **Navy frío como identidad por defecto.** El acento default `#22334a` es serio/corporativo — alineado con "frío como Streaks", lo contrario del posicionamiento divertido.

**Veredicto:** no hay que reconstruir el feedback, hay que **calentarlo, unificarlo y subirle el volumen** en el instante exacto del tap. El 80% del "wow" sale de retocar cosas que ya existen.

---

## 2. El "momento de dopamina"

Propuestas concretas para el instante de palomear. Cada una con **esfuerzo** y si **choca con la simplicidad**.

### 2.1 — Que la explosión sea de LOGRO, no de marca · 🟢 Bajo · No choca
Hoy el burst y el relleno son `--accent` (navy). Propuesta: en el estado de completado, el check se llena y **estalla en `--done` (verde)** o en un degradado verde→acento. El verde es el color cableado a "lo lograste" en la cabeza de todos. Cambio casi de una línea de CSS, impacto emocional enorme. *(Decisión a tomar juntos: verde universal vs. mantener el acento del usuario — se puede hacer que el burst sea verde y el relleno respete el acento elegido.)*

### 2.2 — Háptica en el tap del check · 🟢 Bajo · No choca
Agregar `navigator.vibrate(15)` (o un patrón `[0, 12, 30, 18]` para un "doble toque" satisfactorio) dentro de `CheckBox.handle()` cuando `next === true`. Ya está la infra (`SwipeRow.tsx:13`). En móvil/PWA es **el** golpe de dopamina por excelencia y cuesta una línea. Respeta el toggle de sonido (se puede atar a la misma preferencia o a una propia).

### 2.3 — Un "pop" elástico en la fila, no solo en el círculo · 🟢 Bajo · No choca
Al completar, que la **tarjeta entera** dé un micro-rebote (`scale(1 → 1.02 → 1)` con `cubic-bezier` elástico ~200ms) antes de tachar el texto. Saca el momento de los 26px y lo lleva al objeto que el usuario asocia con la tarea. Una clase temporal + un keyframe.

### 2.4 — Acercar la mascota al momento (mini-reacción in-situ) · 🟡 Medio · No choca si es sutil
El gran activo emocional (el gecko) está en otra pantalla. Propuesta: al completar en **Rutinas**, una **micro-reacción efímera** — un "+1" flotante estilo `pet-gain` (ya existe, index.css:4472) o un pestañeo/saltito del gecko en miniatura en la esquina, 1.2s y se va. Conecta acción ↔ recompensa sin meter al usuario en la pantalla de la mascota ni cargar la UI permanentemente. *(Cuidado de no volverlo permanente: aparece, festeja, desaparece.)*

### 2.5 — Celebración de HITO de racha · 🟡 Medio · No choca (es ocasional)
Lo normal queda sutil; lo **extraordinario** se festeja. Al cruzar 7/30/100 días: confeti corto desde el check (reusar la mecánica de partículas de `check-burst`, escalada), un sonido más rico (acorde de 3 notas en `sound.ts` en vez de 2 blips), háptica más larga, y un toast cálido ("🔥 7 días seguidos"). Como es raro, **no abruma**: premia la constancia justo cuando el cerebro lo pide. La escalera de intensidad (tap normal → hito) es lo que diferencia de Streaks (todo plano) sin caer en Habitica (todo es un evento).

### 2.6 — Estado "día completo" (el clímax) · 🟡 Medio · No choca, suma calma
Cuando se palomea la última tarea del día: la lista hace un respiro —los ítems completados se asientan, aparece un estado vacío **cálido y orgulloso** (el gecko contento + "Listo por hoy ✨" en vez de una lista vacía fría). Convierte el final en recompensa. Refuerza "menos es más": la pantalla más vacía es la más gratificante.

### 2.7 — Sonido con más cuerpo y escalable · 🟢 Bajo · No choca
`playToggle` ya sintetiza (sin archivos, `sound.ts`). Subir de 2 blips a un mini-arpegio (3ª/5ª) para el complete normal, y reservar un acorde mayor resuelto para hitos. Mismo costo de cómputo, más "delicioso". Mantener mute por defecto-on respetado.

### 2.8 — Curva de animación con "vida" · 🟢 Bajo · No choca
Las transiciones del check son `ease`/lineales (index.css:459). Cambiar a un `cubic-bezier` con leve overshoot (ya se usa uno lindo en los toasts: `0.22,1,0.36,1`, index.css:499) hace que el relleno "aterrice" en vez de "aparecer". Detalle barato que se siente premium.

> **Regla transversal:** todo debe respetar `prefers-reduced-motion` (ya hay precedente, index.css:645) y el toggle de sonido. La dopamina es **opt-out**, nunca impuesta.

---

## 3. Simplicidad radical (qué QUITAR o esconder)

El feedback sube de volumen **solo si la pantalla alrededor baja**. Candidatos:

1. **No auto-abrir el asistente** (`ChatSheet.tsx:108`). Que sea un FAB que el usuario invoca. Quita ruido del primer segundo. 🟢
2. **Rebajar o esconder el asistente "chat"** hasta que converse de verdad (AUDIT §2/§5). Hoy promete y no cumple → fricción. Dejar solo "capturá por voz/texto". 🟢
3. **Una sola lente por defecto = "Hoy".** Hay 5 lentes (Hoy/Semana/Horario/Libre/#tags, `RoutinesScreen`). Para el usuario nuevo, mostrar **Hoy** limpio y mover las demás a un selector discreto. Menos decisiones en la pantalla principal. 🟡
4. **Borrar el código/CSS muerto** que ensucia el sistema visual (App.css template de Vite, `.assist-*`, `.chat-*`, MarkdownLite — AUDIT §4). No se ve, pero mantiene el sistema honesto y rápido. 🟢
5. **Densidad de la fila de rutina.** Auditar cuántos elementos compiten en cada tarjeta (hora, tags, racha, target, check). Proponer jerarquía: el **check manda**, lo demás en segundo plano (menor peso/opacidad) hasta interactuar. 🟡
6. **Heatmaps y stats fuera de la home.** Mantener la pantalla principal como "qué hago hoy" + el golpe de completar. La data dura (heatmaps 30/90d) vive en Hábitos/detalle, no compitiendo con el momento. (Ya es así en parte — preservarlo conscientemente.) 🟢
7. **Un acento, no diez, en el onboarding.** Las 10 opciones de color están bien en Config, pero el default debe ser **el de la personalidad de Recallyah** (ver §4), no navy frío. 🟢

**Principio:** cada elemento en la home tiene que justificar por qué le roba atención al check. Si no, se esconde un nivel.

---

## 4. Identidad visual

Objetivo: que Recallyah sea **reconocible al instante** y se sienta **simple, divertida y con carácter** — ni el minimalismo gélido de Streaks ni el barroco de Habitica.

### Color
- **Problema actual:** navy `#22334a` por defecto = serio/frío (lado Streaks). El verde de logro existe pero no protagoniza.
- **Propuesta:** definir un **color-personalidad cálido** como acento de marca por defecto. Candidatos del propio sistema: el **violeta `#5b5bd6`** (ya en la paleta, theme.ts:20 — amigable, moderno, distinto de la competencia) o el **turquesa `#14b8a6`** (fresco, optimista). Reservar:
  - **Acento = personalidad** (violeta/turquesa) → identidad, FABs, selección.
  - **Verde `--done`** → exclusivamente el momento de logro (el burst, el "día completo"). Que el verde *signifique* algo.
  - **Naranja `--streak`** → fuego/racha, ya bien usado.
  Tres colores con trabajo semántico claro = sistema legible y con carácter. *(Mantener los 10 acentos como personalización; cambiar solo el default y la jerarquía semántica.)*
- Conservar el sistema de tokens claro/oscuro existente (está bien armado, theme.ts) — solo recalibrar el default y atar el logro al verde.

### Tipografía
- **Problema:** `system-ui` puro = sin voz (index.css:91).
- **Propuesta:** una **display con carácter para títulos/números grandes** (los contadores de racha, los headers) + system-ui para el cuerpo (mantiene velocidad y peso bajo). Algo redondeado y amistoso (p.ej. una geométrica con terminaciones suaves) le da "sonrisa" sin sacrificar legibilidad. Los **números de racha** son el lugar #1 para inyectar personalidad tipográfica — son lo que el usuario presume.
- Si no se quiere cargar fuente externa por performance: usar peso/tracking/tamaño con más intención (números más grandes y bold en los hitos) ya sube el carácter a costo cero.

### Espaciado y forma
- **Más aire alrededor del check y la tarea del día** — el respiro ES el lujo (lado anti-Habitica). Generosidad en el margen de la home, densidad solo en las vistas de data.
- **Radios:** el sistema 8/12/16/pill (index.css:79) está bien; inclinarse a los **más redondeados** (pill y 16) para lo interactivo → se siente amigable, no corporativo.
- **Sombras suaves** (ya son sutiles, index.css:59) → mantener; la profundidad cálida vence al flat frío de Streaks.

### Personalidad
- **El gecko es el alma de la marca** — es lo único que ni Streaks ni Habitica tienen en este tono (Habitica es RPG genérico; Streaks no tiene mascota). Subirlo de "feature de una pantalla" a **carácter de producto**: que aparezca —sutil— en momentos clave (completar, día completo, hito), que reaccione. Es el vehículo de la calidez.
- **Microcopy con voz.** "Listo por hoy ✨", "🔥 7 días seguidos", reacciones del gecko. Cálido y breve, nunca infantil ni cargado. La voz es parte de la identidad tanto como el color.

**En una frase:** *navy serio → personalidad cálida (violeta/turquesa) + verde que celebra + un gecko con alma + números de racha con orgullo tipográfico.*

---

## 5. Priorización (impacto en la sensación ÷ esfuerzo)

### 🏆 TOP 3 QUICK WINS (máximo wow, mínimo trabajo) — empezar por acá
| # | Idea | Por qué | Esfuerzo |
|---|------|---------|----------|
| **1** | **Háptica en el tap del check** (§2.2) | La dopamina más barata que existe, hoy ausente justo en el gesto clave. Infra ya está. | 🟢 1 línea |
| **2** | **Burst + relleno en verde `--done`, no navy** (§2.1) | Convierte un estallido apagado en un golpe de logro. El cerebro lee verde = gané. | 🟢 ~CSS |
| **3** | **No auto-abrir el asistente** (§3.1) | Quita el ruido del primer segundo gratis → la home respira y el check protagoniza. | 🟢 quitar 1 efecto |

> Los tres juntos son ~1 sesión de trabajo y ya cambian *cómo se siente* la app.

### Segunda ola (alto impacto, esfuerzo medio)
| Prioridad | Idea | Esfuerzo |
|-----------|------|----------|
| 4 | Celebración de hito de racha 7/30/100 (§2.5) | 🟡 Medio |
| 5 | Pop elástico de la fila + curva con overshoot (§2.3, §2.8) | 🟢 Bajo |
| 6 | Mini-reacción de la mascota in-situ al completar (§2.4) | 🟡 Medio |
| 7 | Estado "día completo" cálido (§2.6) | 🟡 Medio |
| 8 | Recalibrar identidad: acento default cálido + verde semántico (§4 color) | 🟡 Medio |
| 9 | Sonido escalable (arpegio normal / acorde en hito) (§2.7) | 🟢 Bajo |

### Tercera ola (carácter de fondo, no urgente)
| Prioridad | Idea | Esfuerzo |
|-----------|------|----------|
| 10 | Voz tipográfica (display para títulos/números de racha) (§4 tipografía) | 🟡 Medio |
| 11 | Una sola lente "Hoy" por defecto + jerarquía de la fila (§3.3, §3.5) | 🟡 Medio |
| 12 | Limpieza de código/CSS muerto (§3.4) | 🟢 Bajo |
| 13 | Microcopy con personalidad (§4) | 🟢 Bajo (continuo) |

---

## Cómo leer esto
Casi todo el **"wow" del momento de completar sale de la primera y segunda ola retocando cosas que ya existen** (el check ya estalla, ya suena, ya hay infra de háptica y de "+1"). No es reconstrucción: es **calentar el color, sumar háptica, unificar la celebración con la acción, y subir el volumen solo en los hitos.** La identidad (§4) es la capa que hace que todo eso se sienta *de Recallyah* y no de cualquier app.

> Siguiente paso sugerido: validar el **TOP 3** juntos, probarlo en mano (es lo único que dice la verdad sobre "se siente delicioso"), y de ahí decidir la segunda ola. **Nada implementado todavía.**
