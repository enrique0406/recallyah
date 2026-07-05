# Recallyah — Design Tokens

> Inventario de la identidad visual de la **web** (`frontend/`) para que el
> equipo de **móvil** (`apps/mobile`, React Native / Expo) replique la
> apariencia sin necesidad de ver la app corriendo.
>
> Fuente de verdad: `frontend/src/index.css` (tokens + componentes),
> `frontend/src/features/**` y `frontend/src/shared/ui/**`.
>
> La web es **mobile-first, una mano, pensada para el pulgar**. El "teléfono"
> es una columna centrada de **max 480px** (`--app-max`). En móvil nativo eso
> es simplemente la pantalla completa.

---

## 0. Lo mínimo que tenés que saber

- **Acento de la app = navy `#22334a`** (no es azul brillante: es casi tinta).
  Todo lo primario (botones, checks marcados, anillo de progreso, tabs activas)
  usa este color.
- **3 colores de estado**: verde `#22c55e` (hecho), naranja `#f59e42` (racha /
  fuego), rojo `#ef4444` (borrar / peligro).
- **Tipografía = system font stack** (San Francisco en iOS, Roboto en Android).
  No hay fuente custom que cargar.
- **Radios**: 8 / 12 / 16 px + pill (999) + círculo (50%).
- **Todo es "tarjeta sobre superficie"**: fondo blanco, borde hairline
  `rgba(0,0,0,.08)` + sombra mínima. Nada de bordes gruesos ni colores planos.
- **Soporta light y dark.** Los valores de ambos están abajo.
- **El "dopamine moment"** al palomear un hábito = check circular que se llena +
  se dibuja el tick + explosión de 6 partículas + 2 blips de audio ascendentes
  (660→990 Hz). Ver §7.

> ⚠️ **Ojo con dos paletas distintas.** La **app** (hábitos, rutinas, notas,
> calendario) usa el navy `#22334a`. La **landing + login** usan una identidad
> de marketing **oscura con dorado `#f6c453`** (§9). Para replicar la app en
> móvil, usá la paleta navy. La dorada es solo para pantallas de marca.

---

## 1. Paleta

### 1.1 Neutrales y superficies

| Token          | Light                  | Dark                  | Uso |
|----------------|------------------------|-----------------------|-----|
| `--bg`         | `#ffffff`              | `#18191c`             | Fondo de la pantalla / shell |
| `--frame-bg`   | `#ffffff`              | `#18191c`             | Fondo plano del body |
| `--surface`    | `#ffffff`              | `#232323`             | Fondo de tarjetas, sheets, inputs |
| `--surface-2`  | `#f0f0f0`              | `#23272f`             | Relleno neutro: chips off, tracks, píldoras, avatar |
| `--border`     | `rgba(0,0,0,.08)`      | `#444444`             | Borde hairline de todo (alias `--line`) |
| `--text`       | `#22334a`              | `#ffffff`             | Texto principal (alias `--ink`) |
| `--text-2`     | `#5b6472`              | `#b9c0cc`             | Texto secundario / labels (alias `--ink-soft`) |
| `--text-3`     | `#9aa3b2`              | `#888c94`             | Placeholder / texto tenue (alias `--ink-faint`) |
| `--tabbar-bg`  | `rgba(255,255,255,.9)` | `rgba(35,35,35,.9)`   | Fondo translúcido de la tab bar (blur) |

### 1.2 Acento (marca)

| Token           | Light                | Dark                     | Uso |
|-----------------|----------------------|--------------------------|-----|
| `--accent`      | `#22334a`            | `#22334a` *(igual)*      | Color primario. Botones, check on, anillo, tabs |
| `--accent-hover`| `#1a2738`            | `#1a2738`                | Extremo oscuro del gradiente de botones primarios |
| `--accent-soft` | `rgba(34,51,74,.10)` | `rgba(160,178,204,.16)`  | Tinte del acento: chips activos, tab activa (desktop), fondo de "hoy" en calendario |
| `--accent-text` | `#22334a`            | `#cdd6e6`                | Texto/íconos en color de acento sobre fondo claro |
| `--on-accent`   | `#ffffff`            | `#ffffff`                | Texto/íconos sobre relleno de acento |

> En **dark**, el acento de relleno sigue siendo el navy `#22334a`, pero el
> **texto** del acento se aclara a `#cdd6e6` para contraste sobre fondos oscuros.

### 1.3 Controles de toggle (decoupled del acento — negro neutro)

| Token             | Light     | Dark      | Uso |
|-------------------|-----------|-----------|-----|
| `--control-on`    | `#1d1d1f` | `#303035` | Estado ON de chips (Sin hora/Mañana…) y del switch |
| `--control-on-ink`| `#ffffff` | `#ffffff` | Texto/knob sobre el control activo |

> Los chips y el switch **no** usan el navy a propósito: usan un negro limpio
> para leerse como "encendido" sin teñir de azul.

### 1.4 Estados semánticos

| Familia | Token           | Light                 | Dark                   | Uso |
|---------|-----------------|-----------------------|------------------------|-----|
| Racha 🔥| `--streak`      | `#f59e42`             | `#f59e42`              | Fuego, racha, "río de fuego" del calendario |
|         | `--streak-soft` | `rgba(245,158,66,.16)`| `rgba(245,158,66,.20)` | Pill de racha en la zona de mascota |
|         | `--streak-text` | `#b4670f`             | `#f59e42`              | Texto de racha sobre fondo suave |
| Hecho ✅| `--done`        | `#22c55e`             | `#22c55e`              | Completado, swipe-to-done, celda de heatmap llena |
|         | `--done-soft`   | `rgba(34,197,94,.16)` | `rgba(34,197,94,.20)`  | Fondo suave de "hecho" |
|         | `--done-text`   | `#15803d`             | `#5fd3a3`              | Texto de "hecho" |
| Peligro 🗑| `--danger`     | `#ef4444`             | `#ef4444`              | Borrar, swipe-to-delete, errores |
|         | `--danger-soft` | `rgba(239,68,68,.12)` | `rgba(239,68,68,.12)`  | Fondo suave de error (toast, chat error) |
|         | `--danger-text` | `#b42318`             | `#b42318`              | Texto de error |

> Alias usados en el código: `--flame`=`--streak`, `--good`=`--done`,
> `--brand`=`--accent`.

### 1.5 Heatmap (neutro → verde "done")

| Token     | Light      | Dark       |
|-----------|------------|------------|
| `--heat-0`| `#edecea`  | `#2a2d33`  | (vacío) |
| `--heat-1`| `#bfe6c9`  | `#1c4630`  |
| `--heat-2`| `#74d495`  | `#1f8a45`  |
| `--heat-3`| `#22c55e`  | `#22c55e`  | (máximo = mismo verde "done") |

### 1.6 Paleta de #tags (etiquetas de color)

Paleta **fija de 5** pasteles tipo gelato (`frontend/src/domain/tags.ts`). El
store asigna "el primer color libre" en este orden. Cada tag es dueño de su
color; es único por tag.

| Nombre   | Hex       | RGB             |
|----------|-----------|-----------------|
| Fresa    | `#f4a6b6` | `244,166,182`   |
| Menta    | `#9fd9bf` | `159,217,191`   |
| Durazno  | `#f7c293` | `247,194,147`   |
| Cielo    | `#a8cdf0` | `168,205,240`   |
| Lavanda  | `#c4b3ee` | `196,179,238`   |

- **Texto del chip** = el mismo tono oscurecido al 45% → `tagInk(rgb)` =
  `rgb(r*0.45, g*0.45, b*0.45)`. (Así el chip pastel siempre tiene texto legible.)
- En **calendario desktop**, un evento con tag se tiñe con
  `color-mix(28% tag + surface)` y una barra lateral de 3px del color del tag.

---

## 2. Tipografía

**No hay fuente externa.** Stack del sistema:

```
system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif
```

En React Native eso es la fuente por defecto de la plataforma (San Francisco /
Roboto). No configures nada especial.

Ajustes globales: `-webkit-font-smoothing: antialiased`,
`text-rendering: optimizeLegibility`.

### Escala tipográfica observada (px → usá el equivalente RN)

| Rol | Tamaño | Peso | Extra |
|-----|--------|------|-------|
| Título de pantalla (`.screen-title`) | 28 | 800 | `letter-spacing:-0.02em` |
| Título de pantalla (notas móvil) | 30 | 800 | |
| Subtítulo de pantalla (`.screen-sub`) | 14 | 400/normal | color `--ink-soft` |
| Nombre de hábito / card text | 16 | 600–700 | `line-height:1.25` |
| Input grande de sheet (`.big-input`) | 22 | 700 | |
| Preview de hora (TimePicker) | 26 | 700 | `tabular-nums` |
| Valor de stat (`.stat-box .v`) | 26 | 800 | `letter-spacing:-0.02em` |
| Label de sección / eyebrow | 12–13 | 700 | `UPPERCASE`, `letter-spacing:0.04em`, color `--ink-faint` |
| Meta chip / hint | 12 | 600 | |
| Tab label | 11 | 600 | |
| Botón primario | 17 | 700 | |
| Body de nota / editor | 17 | 500 | `line-height:1.6` |

**Números** (horas, contadores de tiempo): `font-variant-numeric: tabular-nums`
para que no salten al cambiar de dígito.

**Pesos que se repiten**: 600 (medium/semibold), 700 (bold), 800 (extrabold para
títulos y valores grandes). Casi nada usa 400/regular salvo body largo.

---

## 3. Radios (`--radius-*`)

| Token           | Valor  | Uso |
|-----------------|--------|-----|
| `--radius-sm`   | `8px`  | Inputs chicos, chips de columna del picker, íconos-botón |
| `--radius`      | `12px` | **Default**: cards, tarjetas de hábito, secciones, toasts, sheets internos |
| `--radius-lg`   | `16px` | Cards destacadas, botón primario, sheets (esquinas superiores), modales, zona de mascota |
| `--radius-pill` | `999px`| Pills, chips, switch, barras de progreso, tag-chips |
| `--radius-full` | `50%`  | Checkbox, FAB, avatares, dots, botones circulares |

Tab bar (isla flotante móvil) usa `border-radius: 22px` (valor propio, no token).

---

## 4. Sombras (`--shadow-*`)

Combo de sistema: **borde hairline (`--line`) + sombra mínima**. Nunca sombra
sola sin borde en tarjetas.

| Token           | Light | Dark |
|-----------------|-------|------|
| `--shadow-1` (alias `--shadow`, `--shadow-soft`) | `0 1px 2px rgba(0,0,0,.04), 0 1px 3px rgba(0,0,0,.06)` | `0 1px 2px rgba(0,0,0,.30), 0 1px 3px rgba(0,0,0,.35)` |
| `--shadow-2`    | `0 4px 12px rgba(0,0,0,.07), 0 1px 3px rgba(0,0,0,.05)` | `0 4px 12px rgba(0,0,0,.40), 0 1px 3px rgba(0,0,0,.30)` |
| `--shadow-pop`  | `0 12px 32px rgba(0,0,0,.14), 0 2px 8px rgba(0,0,0,.08)` | `0 12px 32px rgba(0,0,0,.55), 0 2px 8px rgba(0,0,0,.40)` |

- **`--shadow-1`** → tarjetas en reposo, toasts, chips.
- **`--shadow-2`** → botón primario, FAB, hover de cards.
- **`--shadow-pop`** → elementos flotantes que "saltan": tab bar, sheets,
  modales, tooltips.

> En RN traducí a `shadowColor/shadowOffset/shadowRadius/shadowOpacity` (iOS) +
> `elevation` (Android). Guía: shadow-1 ≈ elevation 1–2, shadow-2 ≈ 4–6,
> shadow-pop ≈ 12–16.

---

## 5. Espaciados y layout

No hay tokens de espaciado nombrados; se usan valores directos, muy
consistentes. Escala de facto (px):

`2 · 4 · 6 · 8 · 10 · 12 · 14 · 16 · 18 · 22 · 24`

Patrones:

- **Padding horizontal de pantalla**: `16px` (`.screen-pad`, márgenes de cards).
- **Header de pantalla**: `18px 16px 8px`.
- **Card**: padding `14px 16px`, gap interno `12px`, margen entre cards
  `8px 16px`.
- **Gap entre chips/pills**: `8px`.
- **Sheet**: padding `10px 18px` + safe-area abajo; radio superior `--radius-lg`.
- **Tab bar**: alto `--tabbar-h: 64px`; en móvil es isla flotante a `10px +
  safe-area` del borde, `width: calc(100% - 24px)`, `max-width: 460px`.
- **Área scrolleable**: `padding-bottom: calc(64px + 90px)` para no quedar tapada
  por la tab bar + FAB.
- **FAB**: 60×60, círculo, esquina inferior derecha, gradiente de acento.

**Respetá `prefers-reduced-motion`**: la web reduce casi todas las
transiciones/animaciones a ~0. En RN, respetá el flag equivalente de
accesibilidad para el burst del check y las animaciones de la mascota.

**Touch targets**: mínimo ~44px (calendario, botones). Una mano, pulgar.

---

## 6. Anatomía — Lista de hábitos

Pantalla: `frontend/src/features/habits/screens/HabitsScreen.tsx`.
Orden vertical de la pantalla de Hábitos:

```
┌─────────────────────────────────────┐
│ Header: "Hábitos"                    │  título 28/800
│         "Lo que importa es la        │  sub 14, --ink-soft
│          constancia."                │
├─────────────────────────────────────┤
│ ZONA DE MASCOTA (héroe, §8)          │  card grande con el gecko
├─────────────────────────────────────┤
│ CARD DE PROGRESO (siempre visible)   │  anillo + stats + gecko motivacional
├─────────────────────────────────────┤
│ Lista de FILAS de hábito  ▼          │  o estado vacío
└─────────────────────────────────────┘
```

### 6.1 Card de progreso (`.progress-card`)

- Superficie: `--surface` + borde `--line` + `--shadow-soft`, radio `--radius-lg`,
  `overflow:hidden`, padding 16, gap 14.
- **Anillo de progreso** (`ProgressRing`, `shared/ui/ProgressRing.tsx`):
  SVG 84×84, `stroke: 9`. Track = `--surface-2`, progreso = `--brand`
  (`stroke-linecap: round`), arranca a las 12 en punto (`rotate(-90)`), anima
  `stroke-dashoffset 0.5s ease`. Label centrado = `NN%` (peso 800, 19px).
- **Stats**: label eyebrow ("Progreso de hoy" 12/700 uppercase), "N de M
  hábitos" (16/700), fila con 🔥 y "N rachas activas", fila con flecha de
  tendencia (`↑` verde `--good` / `↓` rojo `--danger` / `→`) y texto comparativo.
- **Gecko motivacional**: PNG anclado a la esquina inferior derecha, `clamp(80px,
  26vw, 112px)`, recortado por el radio del card. Cambia con el % de hoy:
  `0 hábitos → lagarto1 · 100% → lagarto5 · ≥70% → lagarto3 · ≥40% → lagarto4 ·
  resto → lagarto2`.

### 6.2 Fila de hábito (`HabitRow` → usa `.card`)

Misma tarjeta que la agenda: **check a la izquierda + cuerpo**. Envuelta en
`SwipeRow`.

```
┌───────────────────────────────────────────┐
│ ◯   Tomar agua                             │  check + card-text 16/600
│     🔥 5 días   #salud                     │  habit-dot (--flame) + tag-chips
│     ▪▪▫▪▪▫▪ (mini-heat, 14 celdas)         │  celdas 10×10, radio 3
└───────────────────────────────────────────┘
```

- **Check**: `CheckBox` circular (§7).
- **card-text**: 16px, weight 600, `line-height 1.25`. Si `done` → color
  `--ink-faint` + `line-through`.
- **habit-dot** (racha): 🔥 (`--flame`) + "N días", 12/700.
- **tag-chips** (`.tag-chip`): 12/700, texto `--brand-ink`, fondo `--brand-soft`,
  padding `2px 8px`, pill. *(En rutinas el chip toma el color del propio tag.)*
- **mini-heat**: fila de celdas 10×10 radio 3. Vacía = `--heat-0`; hecha =
  `--heat-3`. `off-target` (día no objetivo) = `opacity 0.4`.
- **Swipe**: derecha (fondo verde `--good`) = marcar/desmarcar; izquierda (fondo
  rojo `--danger`) = archivar.

### 6.3 Estado vacío (`EmptyMini`)

Cuando no hay hábitos: componente `EmptyMini` centrado —
ícono del chatbot en **gris** (`grayscale(1)`, `opacity .5`, ~40–56px) arriba del
texto, texto 14/600 color `--ink-faint`, `line-height 1.4`, padding `36px 24px`.
Copy: *"Todavía no seguís ningún hábito. Creá una rutina y activá 'Seguir como
hábito'."*

> Hay un empty state más grande para **rutinas** (`.rt-empty`): título 22/800 con
> el ícono de la IA en marca de agua + tarjetas de plantilla con icon-chips.

---

## 7. El "dopamine moment" (marcar como hecho)

Componente: `frontend/src/shared/ui/CheckBox.tsx` + estilos `.check*` en
`index.css`. **Es la microinteracción firma de la app. Replicala fiel.**

**Estructura visual del check** (`.check`):
- Botón circular 26×26, `border-radius: 50%`.
- **Vacío**: aro de `2px solid --line`, interior transparente, sin tick.
- **Marcado (`.on`)**: relleno `--accent`, borde `--accent`, tick blanco
  (`--on-accent`).
- **Bloqueado (`.is-locked`, ej. día futuro)**: `opacity 0.4`, borde `dashed`,
  no interactivo.

**La secuencia al palomear** (todo en ~0.5s):
1. **Press feedback**: `:active` → `transform: scale(0.9)`.
2. **Relleno**: fondo pasa a `--accent` (`transition 0.16s`).
3. **Tick que se dibuja**: el `<path>` del check (`d="M5 12.6l4.4 4.4L19 7.4"`,
   `stroke-width 3.5`, `round`) usa `stroke-dasharray/offset` y se anima
   `check-draw 0.26s cubic-bezier(0.65,0,0.45,1)` (efecto "se dibuja el trazo").
   El tick además escala de 0.6 → 1 con fade.
4. **Explosión de partículas** (`.check__burst` con clase temporal `.boom`):
   6 puntos que salen radialmente vía `box-shadow` animado (`check-burst 0.5s`),
   color `--accent`. Se quita a los 520ms.
5. **Audio** (`data/sound.ts`, Web Audio sintetizado, sin archivos):
   - Marcar → **dos blips ascendentes**: 660Hz (0.1s) y 990Hz (0.12s, +55ms).
   - Desmarcar → un blip grave de 440Hz.
   - Onda `sine`, volumen ~0.16, respeta un mute persistido
     (`localStorage 'recallyah:sound-muted'`).

**En React Native**: replicá con `Animated`/`Reanimated` (scale + fill + draw del
tick con SVG), un burst de 6 partículas, y `expo-av`/`expo-haptics` para el
sonido (o un tono sintetizado) + un haptic sutil. El detalle de los **dos tonos
ascendentes** es lo que da la sensación de recompensa — no lo cambies por un solo
beep. Respetá reduced-motion (sin burst).

También: al desmarcar el `card-text` recupera color y quita el tachado.

---

## 8. Zona de mascota (gecko) — héroe de Hábitos

`frontend/src/features/habits/components/PetZone.tsx` + `.pet-*` en `index.css`.
Es el elemento más "de juego" y hay que cuidarlo.

- **Contenedor** (`.pet-zone`): card `--surface` + borde + `--shadow-soft`, radio
  `--radius-lg`, `overflow:hidden`, columna centrada.
- **Escenario** (`.pet-stage`): disco radial sutil detrás de la mascota
  (`--surface-2`, en dark `rgba(255,255,255,.055)`) + **sombra de piso** elíptica
  para que no flote. `min-height: clamp(11rem, 42vw, 14rem)`.
- **Tres fases de UI**:
  1. **Incubando** (días 1–2): huevo en el nido; se reproduce la animación solo
     al tocar. Pie: "Día N de 3" + `incu-dots` (barritas 28×6, on = `--accent`).
  2. **¡Naciendo!** (día 3): instante de transición, sin huevo.
  3. **Nacido**: gecko idle animado; tocar → animación de interacción (`inter`).
     Cabecera con el nombre del gecko; navegación de fases `‹ [gecko] ›`; barra de
     progreso (`--accent` sobre track `--surface-2`) con flechas `▲▲▲` (color
     `--good`) que aparecen al sumar puntos; pill de racha de conexión
     (fondo `--flame-soft`, texto `--streak-text`, 🔥).
- **Colección de geckos** (`GeckoCollectionSheet`): grid 3 columnas; desbloqueado
  a color, bloqueado en silueta (`filter: brightness(0)` claro /
  `brightness(0) invert(1)` dark), con barrita de puntos.
- **Animación de sprites**: frames PNG reproducidos por `GeckoPlayer`. FPS: idle
  7, interacción 11, huevo 9.

> Los assets viven en `frontend/src/assets/pet/**` (huevo: nest/idle/break;
> gecko por tipo/fase/tema light-dark). Reutilizalos en móvil.

---

## 9. Estilos de componentes base

### 9.1 Botones

| Clase | Look |
|-------|------|
| `.btn-primary` | Full-width, **gradiente** `linear-gradient(145deg, --accent, --accent-hover)`, texto `--on-accent`, radio `--radius-lg`, padding 16, 17/700, `--shadow-2`. Disabled: `opacity .45`, sin sombra. |
| `.btn-ghost` | Full-width, fondo `--surface-2`, texto `--ink-soft`, radio `--radius`, padding 13, weight 700. |
| `.compose-save` | Pill, fondo `--brand`, texto `--on-accent`, 8×18, 14/700. |
| `.icon-btn` | 40×40, radio `--radius`, `--surface` + `--shadow-soft`, ícono 20×20 centrado. |
| `.fab` | 60×60 círculo, gradiente de acento, `--shadow-2`, ícono 28. |
| `.tpk-btn--cancel` / `--confirm` | Par de acciones de footer: cancel = `--surface-2`; confirm = `--accent`/`--on-accent`. |
| Segmented (`.cfg-seg__btn`) | Fila de opciones: off = `--surface-2`/`--ink-soft`; on = `--accent`/`--on-accent`. |

### 9.2 Inputs

| Clase | Look |
|-------|------|
| `.tag-input` | Fondo `--surface-2`, borde `--line`, radio `--radius`, padding `10×12`, 15px. **Focus**: borde `--accent` + fondo `--surface`. |
| `.big-input` | Sin borde, transparente, 22/700, placeholder `--ink-faint`. Para el título de un sheet. |
| `.inline-edit` | Fondo `--surface-2`, radio `--radius-sm`, `outline: 2px solid --brand`, 16/600. Edición inline dentro de una card. |
| `.search-box` / `.notes-search` | Fila con ícono lupa (`--ink-faint`) + input transparente, sobre `--surface`/`--surface-2` con borde. |
| Focus global | `:focus-visible` (solo teclado) → `outline: 2px solid --accent`, offset 2px. Puntero no muestra anillo. |

### 9.3 Cards y superficies

Tratamiento **de sistema** (regla compartida en `index.css`): `.card`,
`.habit-row`, `.tpl-card`, `.progress-card`, `.stat-box`, `.section`,
`.compose`, `.search-box` → todos llevan `border: 1px solid --line`.

- **Base**: `--surface` + borde `--line` + `--shadow-soft` + radio `--radius`.
- **`.card`**: padding `14×16`, flex, gap 12, `touch-action: pan-y` (para swipe).
- **`.section`**: bloque con título eyebrow `h4` (13px uppercase `--ink-faint`).
- **`.stat-box`**: centrado; valor 26/800 (con `.flame` en `--flame`) + label
  12/600 `--ink-faint`.

### 9.4 Chips / pills / tags

| Clase | Look |
|-------|------|
| `.pill` | Pill, `--surface` + borde, `--ink-soft`, 14/600. **Active**: fondo `--text`, texto `--bg` (invierte). |
| `.chip` | Pill, fondo `--surface-2`, `--ink-soft`, 14/600. **On**: `--control-on` (negro) + `--control-on-ink`. |
| `.tag-chip` | Pill mini `2×8`, texto `--brand-ink` sobre `--brand-soft`, 12/700. |
| `.meta-chip` | Inline, 12/600, `--ink-soft`; variante `.time` en `--brand-ink`. |
| `.lens-badge` | Pill mini, `--ink-faint` sobre `--surface-2`, 11/700. |
| `.day-cell` | Cuadrado (aspect 1), `--surface-2`/`--ink-soft`; **on** = `--brand`/`--on-accent`. |

### 9.5 Checkbox (ver §7 para la interacción)

- Circular 26×26. Vacío = aro `2px --line`. On = relleno `--accent` + tick blanco.
- Variante **todo de markdown** (`.md .todo .box`): cuadrado 18×18, radio 5,
  borde `--ink-faint`; checked = `--good` + tick blanco + texto tachado.

### 9.6 Switch (toggle)

`.switch`: 50×30, pill, fondo `--line`; knob 24×24 círculo `--on-accent` con
sombra. **On**: fondo `--control-on` (negro neutro), knob se desplaza 20px.

### 9.7 Tab bar

- **Móvil**: **isla flotante** fija abajo — `width: calc(100% - 24px)`, max 460,
  alto 64, `border-radius: 22px`, fondo translúcido `--tabbar-bg` con
  `backdrop-filter: blur(14px) saturate(160%)`, borde `--line`, `--shadow-pop`.
- **Tab**: columna ícono (24×24) + label 11/600. Inactiva `--ink-faint`, activa
  `--brand`.
- **Desktop (≥768px)**: se convierte en **sidebar** lateral; tab activa = fondo
  `--accent-soft` + texto `--accent-text`. (En móvil nativo ignorá el modo
  desktop.)

### 9.8 Bottom sheets y modales

- **`.sheet`**: sube desde abajo, `--surface`, esquinas superiores `--radius-lg`,
  `--shadow-pop`, `max-height: 92dvh`, backdrop `rgba(20,18,30,.42)`. Grip 42×5
  pill `--line` arriba.
- **Títulos de sheet**: eyebrow 12–13px uppercase `--ink-faint`.
- **`.field`**: separador `border-top: 1px --line` + label con ícono 14px.
- **`.sheet-x`** (cerrar): 30×30 círculo `--surface-2`/`--ink-soft`.
- **TimePicker** (`.tpk-*`): trigger tipo pill + modal con columnas
  hora/minuto/am-pm; ítem seleccionado = `--accent`/`--on-accent`; preview 26/700
  en `--accent-text`. En móvil el modal sube como bottom-sheet.

### 9.9 Toasts

`.toast`: fila `--surface` + borde + `--shadow-pop`, radio `--radius`, 0.9rem.
Variante `.toast--error`: borde `--danger`, fondo `--danger-soft`, texto
`--danger-text`. Contenedor `.toaster` fijo sobre la tab bar, `pointer-events`
solo en el toast.

---

## 10. Identidad de marca (landing + login) — piel "sticker" coral/crema

Solo para **marketing / autenticación** (`features/auth/screens/auth.css`,
`features/landing`). **No** es la paleta de la app (navy). Estado **actual**
(rediseño del commit `1c18a1d style(auth): rediseño de la pantalla de login` en
el repo web `mejoras-fase-1-3`). ⚠️ Reemplaza la vieja piel "oscura+dorada": ya
**no** es oscura — es un **sticker coral/crema/dorado** de la landing.

### Paleta (`:root` de `.auth-page`)

| Token | Hex | Uso |
|-------|-----|-----|
| `--coral` | `#ef5a78` | Fondo de página (desktop) |
| `--coral-deep` | `#8e2f4b` | Texto de error, sombra dura del shell, links de términos |
| `--crema` | `#fff1dc` | Fondo de la tarjeta **y de la pantalla en mobile** |
| `--azul` | `#53c3f1` | Anillo de foco de inputs (`outline`/borde) |
| `--dorado` | `#f5b53f` | Botón submit y pestaña activa |
| `--dorado-deep` | `#c98c1e` | "Labio" de la sombra dura (offset sólido) del botón/pestaña |
| `--tinta` | `#2a1220` | TODO el texto sobre crema/blanco |
| tinta @ .62 | `rgba(42,18,32,.62)` | Subtítulo / texto secundario |
| tinta @ .40 | `rgba(42,18,32,.40)` | Placeholder |
| tinta @ .18 | `rgba(42,18,32,.18)` | Borde de input en reposo |
| tinta @ .06 | `rgba(42,18,32,.06)` | Fondo del contenedor del switch |

### Tipografía

- **Bricolage Grotesque** (800/700): marca, título, labels, texto de botones/pestañas. `letter-spacing` negativo (−0.025em en el título).
- **Schibsted Grotesk**: cuerpo (subtítulo, inputs, términos).
- **Space Grotesk** (mono, 0.75rem, `letter-spacing .06em`): el divisor "o con tu correo".

### Firma visual: sombra dura tipo "sticker"

Nada de sombras difusas: **offset sólido sin blur**.
- Botón submit: `box-shadow: 0 .25rem 0 var(--dorado-deep)` (labio de 4px). Hover sube (`translateY(-2px)`, labio 6px); active baja (`translateY(2px)`, labio 1px).
- Pestaña activa: `0 .125rem 0 --dorado-deep` (labio 2px).
- Shell desktop: `0 1.125rem 0 rgba(142,47,75,.45)` (coral-deep).
- En RN el labio se replica con `borderBottomWidth` (o una capa apilada), no con `elevation` (que difumina).

### Layout

- **Desktop**: split — `.auth-visual` (video `auth.mp4`, fondo coral-deep) + `.auth-card` (crema). Shell `min(66rem, …)`, radio 1.75rem, sombra dura coral-deep.
- **Mobile (<40rem)**: el video se **oculta**; la tarjeta pasa a **crema a pantalla completa** (transparente sobre el shell crema), `max-width 30rem`, centrada. **Esto es lo que replica la app mobile.**
- Radios: inputs/tabs `~0.6–0.75rem`; shell/modales `1.25–1.75rem`.

### Estructura del form (orden)

marca (logo + "Recallyah") · título (`Creá tu cuenta` / `Entrá a tu cuenta`) ·
subtítulo (`Rutinas, hábitos y notas. Sin fricción.`) · switch login/registro ·
[términos, solo signup] · [Google + divisor, solo si hay client id] ·
campos (Nombre/Apellido solo signup → Correo → Contraseña) · submit ·
[`¿Olvidaste tu contraseña?`, solo login] · error.

> La app mobile omite Google/Turnstile/olvido (features web); replica marca,
> título, switch, términos, campos, submit y error con esta piel.

---

## 11. Checklist rápido para el dev de móvil

- [ ] Cargá los tokens de §1 como un objeto de theme (light + dark) y resolvé por
      `useColorScheme()`.
- [ ] Acento primario = **navy `#22334a`**, no un azul brillante.
- [ ] Botones primarios y FAB = **gradiente 145°** navy→`#1a2738`, no plano.
- [ ] Tarjetas = superficie + **borde hairline + sombra mínima**, radio 12.
- [ ] Checkbox circular con el **dopamine moment completo** (§7): fill + tick que
      se dibuja + burst de 6 partículas + 2 blips ascendentes + haptic.
- [ ] Racha siempre con 🔥 y el naranja `#f59e42`; hecho con verde `#22c55e`.
- [ ] #tags = paleta pastel fija de 5 (§1.6), texto = tono al 45%.
- [ ] Tipografía del sistema; pesos 600/700/800; `tabular-nums` en horas.
- [ ] Respetá reduced-motion.
- [ ] La piel coral/crema/dorado (§10) es SOLO marca (landing/login), no la app.
```
