> **2026-08-09 — Widgets DESACTIVADOS.** Este documento es la spec/historia
> original (nombres viejos "Recalia", solo el widget 2×2 de racha). El
> estado actual, completo y al día — los otros 4 widgets 4×2 que se
> construyeron después, por qué está todo apagado ahora y cómo reactivarlo —
> vive en `apps/mobile/WIDGETS-HANDOFF.md`. Empezar por ahí, no por acá.

# Recalia · Widgets 2×2 — spec de implementación

Documento fuente para implementar los widgets de pantalla de inicio de Recalia.
Diseño cerrado; lo que falta es el código. Va pensado para que Claude Code lo lea
completo antes de tocar archivos.

---

## 1. Contexto

- App: **Recalia** (React Native / Expo, backend NestJS + Prisma).
- Objetivo del widget: que el usuario vea su estado de racha **sin abrir la app**,
  y que al tocarlo entre directo a la pantalla que corresponde.
- Formato único por ahora: **2×2** (`systemSmall` en iOS, `2x2` en Android).
- Idioma: español de Costa Rica, voseo.

---

## 2. Anatomía del widget

El widget se divide en dos bandas horizontales. Esta es la regla que no se rompe.

```
┌───────────────────────────────┐  ← 158 × 158 pt · radio 34 pt (23.5 %)
│  ░░░░░░░░░░░░░░░░░░░░░░░░░░░  │
│  ░  ZONA DE COPY  38 %     ░  │     padding lateral 15 pt (9.5 %)
│  ░  máx. 2 líneas          ░  │     texto centrado vertical, alineado izquierda
│  ░░░░░░░░░░░░░░░░░░░░░░░░░░░  │
├───────────────────────────────┤  ← y = 60 pt
│                               │
│      ZONA DE PERSONAJE 62 %   │     el personaje ARRANCA exactamente aquí
│      sangra por el borde      │     y se recorta contra el borde inferior
│      inferior y los lados     │
└───────────────────────────────┘
```

**Constantes**

| Token | Valor | Nota |
|---|---|---|
| `WIDGET_SIZE` | 158 pt | referencia iOS 2×2 |
| `CORNER_RADIUS` | 23.5 % del lado | 37 pt a 158 pt |
| `COPY_ZONE_H` | 38 % | 60 pt |
| `CHAR_ZONE_H` | 62 % | 98 pt |
| `COPY_PADDING_X` | 9.5 % | 15 pt |
| `COPY_FONT_SIZE` | 8.2 % del ancho | ≈ 13 pt, peso 700, tracking −1.5 % |
| `COPY_LINE_HEIGHT` | 1.14 | |
| `COPY_MAX_LINES` | 2 | truncar con `…`, nunca 3 |
| `CHAR_MAX_WIDTH` | 122 % del ancho | puede sangrar por los lados |

**Cómo se calcula el tamaño del personaje** (ya aplicado en los PNG, replicar si se
cambia el arte):

```
ratio = spriteW / spriteH
H     = min(0.98, 1.22 / ratio)          // alto del sprite como fracción del widget
bleed = max(0, H - 0.62)                 // cuánto se sale por abajo
top   = 38 %                             // invariante: siempre arranca en 38 %
```

Sprites muy anchos (hamaca, rana que asoma) dan `H < 0.62`: se anclan al borde
inferior con 1.2 % de sangrado y dejan más aire arriba. Está bien.

---

## 3. Reglas de copy

Estilo Duolingo: una frase corta, en voseo, que diga un estado o pida una acción.

- **Máximo 24 caracteres** para que entre en 2 líneas a 13 pt. Verificar en runtime.
- Sin emojis. Sin números romanos. Los números arábigos sí (`Racha de 7 días`).
- Voseo: «Activá», «Completá», «Seguí», «Repasá». Nunca «Activa» ni «Activás tú».
- Nunca insultar ni culpar al usuario. `Perdiste la racha` es el límite; no ir más allá.
- El copy es **dato**, no diseño: viene del backend o del estado local, no hardcodeado
  en el layout.

---

## 4. Tokens de color

Cada widget es un degradado vertical de dos paradas más un halo circular opcional
detrás del personaje.

```ts
type WidgetTheme = {
  id: string;
  bgTop: string;
  bgBottom: string;
  halo?: { r: number; color: string };  // r en unidades de un viewBox 0 0 200 200
  sprite: string;                        // nombre de archivo sin extensión
  textTone: 'light' | 'dark';            // light = #FFFFFF, dark = #241E30
};
```

Regla de contraste ya validada: **todos los pares copy/fondo superan 4.5:1**.
El más ajustado es `marmol` (4.85:1). Si se cambia un fondo, revalidar antes de mergear.

---

## 5. Catálogo (25 temas)

`id` es la clave estable. No renombrar: se persiste en preferencias del usuario.

### Ajolote (rojo)

| id | bgTop | bgBottom | sprite | tono | estado que representa | copy de ejemplo |
|---|---|---|---|---|---|---|
| `axo_fuerza` | `#8E2247` | `#5A1130` | `axo_flex` | light | racha activa | ¡Racha de 7 días! |
| `axo_celebracion` | `#FFE0D2` | `#FFB79E` | `axo_porrista` | dark | día completo | ¡Completaste el día! |
| `axo_descanso` | `#FFCE8F` | `#F79A5C` | `axo_hamaca` | dark | día de pausa | Hoy toca descansar |
| `axo_estudio` | `#4A2244` | `#2A122A` | `axo_estudio` | light | sesión enfocada | Sesión de estudio |
| `axo_creacion` | `#FFD3CC` | `#FFA9A0` | `axo_pintor` | dark | hábito creativo | Tu hábito creativo |
| `axo_offline` | `#2E1D33` | `#150D1B` | `axo_skull` | light | racha perdida | Perdiste la racha |

### Gecko (azul)

| id | bgTop | bgBottom | sprite | tono | estado | copy de ejemplo |
|---|---|---|---|---|---|---|
| `gko_atento` | `#D6DCFF` | `#A9B6FA` | `gko_atento` | dark | tarea en curso | Seguí anotando |
| `gko_trofeo` | `#FFD35E` | `#F5A623` | `gko_trofeo` | dark | logro | ¡Logro desbloqueado! |
| `gko_sorpresa` | `#9FD2FF` | `#5FA8F0` | `gko_sorpresa` | dark | notificación | ¡Alguien te retó! |
| `gko_alerta` | `#232C7A` | `#0F1440` | `gko_enojado` | light | racha en riesgo | Tu racha corre riesgo |
| `gko_reflexion` | `#F5EEDC` | `#E3D6B8` | `gko_pensativo` | dark | resumen semanal | Repasá tu semana |
| `gko_vacio` | `#BDC0DE` | `#8E92BC` | `gko_triste` | dark | pendientes hoy | No registraste nada |
| `gko_sindatos` | `#DED2F5` | `#B39FEA` | `gko_confundido` | dark | onboarding | Todavía sin hábitos |
| `gko_noche` | `#2A3170` | `#0D1030` | `gko_dormido` | light | jornada cerrada | Día cerrado |

### Legendarios (skins desbloqueables)

| id | bgTop | bgBottom | sprite | tono | copy de ejemplo |
|---|---|---|---|---|---|
| `leg_lava` | `#5A1E0A` | `#1C0806` | `leg_lava` | light | ¡Racha ardiendo! |
| `leg_galaxia` | `#1E2160` | `#0A0B2A` | `leg_galaxia` | light | Racha estelar |
| `leg_cyber` | `#2E1156` | `#100626` | `leg_cyber` | light | Modo turbo activo |
| `leg_madera` | `#3A2E1C` | `#16120B` | `leg_madera` | light | Raíces firmes |
| `leg_marmol` | `#7E6A8C` | `#3F3050` | `leg_marmol` | light | Hábito esculpido |
| `leg_tinta` | `#F2ECF7` | `#D2C4E2` | `leg_tinta` | dark | Trazo perfecto |
| `leg_espectro` | `#12343A` | `#05171B` | `leg_espectro` | light | Racha fantasma |
| `leg_boceto` | `#F8F3E9` | `#E2D8C6` | `leg_boceto` | dark | Apenas empezás |
| `leg_cristal` | `#E9DCFB` | `#BCA0F2` | `leg_cristal` | dark | Racha de cristal |

### Rana

| id | bgTop | bgBottom | sprite | tono | copy de ejemplo |
|---|---|---|---|---|---|
| `rana_ok` | `#FFF6E3` | `#FFDFA6` | `rana_ok` | dark | ¡Hábito completado! |
| `rana_asoma` | `#2E5A6E` | `#132C3A` | `rana_asoma` | light | ¿Qué toca hoy? |

---

## 6. Selección del tema en runtime

El widget **no elige** el tema. Recibe un `themeId` ya resuelto. La resolución vive en
la app, en una función pura y testeable:

```ts
// src/widgets/resolveWidgetTheme.ts
export function resolveWidgetTheme(s: WidgetState): { themeId: string; copy: string } { ... }
```

Prioridad sugerida (de mayor a menor):

1. `streakBrokenToday` → `axo_offline`
2. `streakAtRisk` (quedan < 3 h del día y hay pendientes) → `gko_alerta`
3. `dayComplete` → skin legendaria equipada, si hay; si no, `axo_celebracion`
4. `restDay` → `axo_descanso`
5. `pendingHabits > 0` → `gko_vacio` con conteo real
6. `habitsTotal === 0` → `gko_sindatos`
7. después de las 22:00 con el día cerrado → `gko_noche`
8. fallback → `rana_asoma`

Restricción de producto: **no más de 2 estados negativos activos por semana.**
`axo_offline` y `gko_vacio` cansan si aparecen todos los días. Llevar un contador
en storage y degradar a `rana_asoma` si se excede.

---

## 7. Assets

```
assets/widgets/
  bg/                 # opcional: si se prefiere PNG al degradado nativo
  sprites/            # 21 PNG con alfa, lado mayor 230 px
    axo_flex.png  axo_porrista.png  axo_senala.png  axo_hamaca.png
    axo_estudio.png  axo_pintor.png  axo_skull.png  axo_datos.png
    gko_atento.png  gko_trofeo.png  gko_sorpresa.png  gko_enojado.png
    gko_pensativo.png  gko_triste.png  gko_confundido.png  gko_asustado.png
    gko_dormido.png
    leg_lava.png  leg_galaxia.png  leg_cyber.png  leg_madera.png
    leg_marmol.png  leg_tinta.png  leg_espectro.png  leg_boceto.png  leg_cristal.png
    rana_ok.png  rana_asoma.png
```

- Los sprites ya vienen recortados, con fondo transparente y **sin restos de texto**
  (había fragmentos de rótulo pegados en `axo_estudio` y `axo_pintor`; ya se quitaron).
- Para pantallas @3x hace falta re-exportar a 690 px de lado mayor desde el arte original.
  Los 230 px actuales sirven para @1x/@2x en 2×2, no para tamaños mayores.
- `axo_datos` y `gko_asustado` están disponibles pero sin tema asignado.

---

## 8. Implementación

### iOS

Ruta recomendada: **`expo-widgets`** (paquete oficial de Expo, iOS únicamente,
bundled ~56.x). Permite escribir el widget con componentes `@expo/ui/swift-ui`
sin bajar a Swift.

```json
// app.json
{
  "expo": {
    "plugins": [
      ["expo-widgets", {
        "groupIdentifier": "group.com.recalia.app",
        "widgets": [{
          "name": "RecaliaStatus",
          "displayName": "Recalia",
          "description": "Tu racha de un vistazo",
          "contentMarginsDisabled": true,
          "supportedFamilies": ["systemSmall"]
        }]
      }]
    ]
  }
}
```

`contentMarginsDisabled: true` es obligatorio: el diseño llega hasta el borde y el
personaje sangra. Con los márgenes del sistema activados se rompe el recorte.

Actualización desde la app: `RecaliaStatus.updateSnapshot({ themeId, copy })` cuando
cambia el estado, y `updateTimeline([...])` para programar el cambio a `gko_noche`
a las 22:00 sin depender de que la app esté abierta.

No usar Expo Go: requiere development build.

### Android

`expo-widgets` no cubre Android. Dos opciones, en orden de preferencia:

1. **`react-native-android-widget`** — tiene config plugin para Expo y se escribe el
   layout en JSX. La más rápida para paridad visual.
2. Módulo nativo propio con **Jetpack Compose Glance** + `SharedPreferences` como canal
   con la app. Más control, mucho más trabajo.

Detalle Android: el radio de esquina lo impone el launcher, no la app. No forzar 23.5 %;
usar `@android:dimen/system_app_widget_background_radius` y dejar que el sistema recorte.

> Estas librerías se mueven rápido. Verificar versiones y compatibilidad con el SDK de
> Expo que use el proyecto antes de instalar; lo de arriba es el punto de partida, no
> una versión fijada.

### Canal de datos

App Group (iOS) / SharedPreferences (Android) con una sola clave:

```json
{ "themeId": "gko_vacio", "copy": "Te falta 1 hábito", "updatedAt": 1730000000 }
```

Un solo objeto, no una clave por campo: evita estados intermedios donde el copy ya
cambió y el tema todavía no.

### Deep link

Tocar el widget abre `recalia://today`. Si el tema es `gko_reflexion`, abrir
`recalia://week`. Nada más: en 2×2 no hay zonas tocables múltiples en iOS.

---

## 9. Criterios de aceptación

- [ ] El personaje arranca exactamente en el 38 % de la altura en los 26 temas.
- [ ] Ningún copy de 24 caracteres se corta ni pasa de 2 líneas, en la pantalla más
      chica soportada.
- [ ] Contraste copy/fondo ≥ 4.5:1 en los 26 temas.
- [ ] El widget se ve correcto con «Texto más grande» activado (probar al 130 %).
- [ ] `resolveWidgetTheme` tiene tests unitarios para las 8 ramas de la sección 6.
- [ ] Al cambiar de estado en la app, el widget refleja el cambio en < 60 s.
- [ ] Sin llamadas de red desde el widget: solo lee del storage compartido.
- [ ] Modo oscuro del sistema no altera los fondos (son de marca, no semánticos).

---

## 10. Fuera de alcance por ahora

- Tamaños 4×2 y 4×4.
- Widgets de pantalla de bloqueo (`accessoryCircular`, etc.).
- Live Activities. `expo-widgets` las soporta y encajarían con el minijuego
  «Cazar Bichos», pero es otra tarea.
- Widget configurable (que el usuario elija skin desde el long-press).

---

## 11. Próxima ronda: widgets FUNCIONALES (2026-08-04)

El widget de racha (arriba) es de solo lectura — informa un estado. Esta
ronda es distinta: widgets que además **actúan** (togglear un hábito, sumar
un contador) o que rotan solos con el reloj. Mockups de los 5 conceptos
explorados: `widget-concepts.html` (artifact, no en el repo — ver historial
de chat del 2026-08-04 si hace falta regenerarlo).

### Qué se construye (mañana, no hoy)

Los **4** siguientes — el de "Racha del calendario" (heatmap global) queda
afuera de esta ronda:

1. **Cuadro de hábitos** (4×2) — hábitos de hoy con checkbox tocable.
   Anillo de progreso con fracción "hechos/total" (ej. "2/4") adentro.
2. **Rotador de eventos** (4×2) — el próximo evento; cambia solo según la
   hora (varias entradas de timeline, no algo que el usuario deslice).
   Fracción "hechos/total" = eventos ya pasados / total de hoy.
3. **Contador rápido** (2×2) — hábito de conteo (agua, páginas) con anillo
   de progreso + botón "+" que suma sin abrir la app.
4. **Constancia por hábito** (4×2, horizontal — más ancho que alto, igual
   forma que los otros dos de 4×2) — nombre del hábito arriba + grilla mini
   de días, 10×3 = 30 días (en un 4×4 entrarían 10×9 = 90). La grilla se
   tiñe con el color del #tag del hábito, no con un color fijo.

### Regla de diseño para la integración real

**Usar el sistema de diseño REAL de la app, no los colores del mockup.**
Los mockups usaron verde/azul/turquesa/coral inventados para mostrar rango
visual, pero la integración tiene que salir de lo que YA existe:
`src/theme/theme.ts` (colors, radius, spacing, fontSize — mismo mapeo que
`apps/mobile/src/features/widgets` documentó en la conversación del
2026-08-03), el estilo "sticker 3D" (labio inferior) de `Button.tsx`, y — si
un widget necesita color por hábito — el catálogo real de `TAG_PALETTE`
(`domain/tags.ts` / `tag-catalog.ts`), NO un lavanda inventado.

### Lo que hace falta ANTES de escribir código (ver también sección 8)

- **Hábitos, eventos y contador necesitan escritura de vuelta** (togglear,
  sumar) — a diferencia del widget de racha, que solo lee. En iOS eso es
  App Intents (mínimo iOS 17); definir qué pasa en versiones viejas.
- **Constancia por hábito necesita configuración**: elegir CUÁL hábito
  mostrar implica una pantalla de configuración del widget (long-press →
  Editar), pieza aparte de construir.
- Elegir con cuál de los 4 arrancar — no conviene ir por los cuatro a la vez.

### Build de iOS con el fix del negro (build 14)

Subido a TestFlight el 2026-08-04 (`eas submit`, confirmado
"Submitted your app to Apple App Store Connect!"). Apple tarda ~5-10 min en
procesarlo — para cuando se escribió esta nota ya debería estar disponible.
Verificar en https://appstoreconnect.apple.com/apps/6794951200/testflight/ios
o directo en el dispositivo:
1. Vista previa en la galería de widgets — ya NO debería verse negra.
2. Agregarlo a la pantalla de inicio — debería renderizar bien de entrada.
3. Abrir Recallyah — el widget debería sincronizar con los datos reales
   (racha, hábitos pendientes) via `WidgetSync`.

Si sigue en negro en alguno de los tres pasos, es un bug distinto al que se
arregló hoy (placeholder con `themeId` faltante) — retomar la investigación
desde ahí, no asumir que es lo mismo.
