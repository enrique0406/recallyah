# Widgets de pantalla de inicio — HANDOFF (desactivados, 2026-08-09)

> Estado: **DESACTIVADOS a propósito**, iOS y Android, los 5 widgets. El
> código completo sigue en el repo (nada se borró), pero no se compilan a
> partir del próximo `expo prebuild`/build. Este documento es el punto de
> entrada único para retomarlo: qué se construyó, qué se probó, qué falló,
> qué NO se llegó a diagnosticar, y cómo reactivarlo paso a paso.
>
> Nada de lo que describe este documento está commiteado — ver
> [Estado del working tree](#estado-del-working-tree-todo-sin-commitear) al
> final antes de tocar nada.

---

## 1. Por qué está desactivado

Después de conseguir que el build 28 compilara y subiera a TestFlight sin
errores (ver [§6](#6-historial-de-builds-de-testflight)), David lo probó en
el dispositivo real y los widgets **seguían sin andar bien** — al punto de
pedir que se desactiven en vez de seguir iterando a ciegas por build.

**Importante para quien retome esto**: en esta conversación NO quedó
registrado el síntoma exacto que se vio en el dispositivo (¿pantalla negra?
¿layout roto? ¿cuál de los 5 widgets, o todos? ¿en la galería, al
agregarlo, o ya agregado con datos reales?). Todo lo de abajo (§2-§5) pasó
una revisión de código exhaustiva (fidelidad visual + los bugs conocidos de
`frame()`/`aspectRatio`/ReferenceError) y quedó `tsc` limpio, pero **nunca
se verificó en pantalla real más allá del build 28 recién subido** — no hubo
tiempo entre que terminó de procesar en Apple y la decisión de desactivar.

**Primer paso al retomar**: preguntar/confirmar qué se vio exactamente en el
device. Sin ese dato, cualquier intento de arreglo es a ciegas otra vez.

---

## 2. Cómo reactivarlos

Todo el código quedó intacto. Reactivar es mecánico, dos lugares:

1. **`apps/mobile/src/widgets/enabled.ts`**: cambiar
   `export const WIDGETS_ENABLED = false;` a `true`. Esto vuelve a montar
   `<WidgetSync/>`, `<WidgetTutorialTrigger/>`, `<WidgetTutorialModal/>` en
   `app/_layout.tsx`, vuelve a registrar el task handler de Android en
   `index.ts`, y vuelve a mostrar la sección "Widgets" en Ajustes.

2. **`apps/mobile/app.json`**: falta volver a agregar los dos plugins que se
   sacaron del array `expo.plugins` — **el contenido exacto** (los 5
   widgets, `systemFamilies`, `targetCellWidth/Height`, etc.) está en el
   diff de este mismo cambio (`git diff -- apps/mobile/app.json`, todavía
   sin commitear al escribir esto) o en el historial de git si ya se
   commiteó. Son los bloques `"expo-widgets"` y `"react-native-android-widget"`,
   ambos con sus 5 entradas (`RecallyahStatus`, `RecallyahHabitMap`,
   `RecallyahCalendar`, `RecallyahStreak`, `RecallyahTodayEvents`).

3. `plugins/withWidgetFont.js` y `plugins/withUserScriptSandboxingFix.js` **NO
   se tocaron** — quedaron activos en `app.json` a propósito: ambos tienen
   guards que no-opean sin `ExpoWidgetsTarget` (verificado leyendo su código
   y el de la librería `xcode` que usan por debajo), así que no hacía falta
   sacarlos. Al reactivar los plugins de arriba, vuelven a hacer su trabajo
   sin cambios.

4. `npx expo prebuild --platform ios/android --clean` + build de EAS.

No hace falta tocar `package.json`/`pnpm-lock.yaml`: las dependencias
(`expo-widgets`, `react-native-android-widget`, `@expo/ui`, `expo-asset`,
`expo-file-system`) se dejaron instaladas.

---

## 3. Qué se construyó esta ronda (2026-08-08/09)

Cinco widgets, dos plataformas cada uno (10 componentes visuales) + un
sistema de paleta compartido:

| Widget | Nombre nativo | Tamaño | Qué muestra |
|---|---|---|---|
| Status (racha de skins) | `RecallyahStatus` | 2×2 / `systemSmall` | Gradiente + personaje según el catálogo de 25 temas de `themes.ts` (el widget MÁS viejo, de la ronda anterior — no tocado esta vez, incluido en la desactivación igual). |
| Mapa del hábito | `RecallyahHabitMap` | 4×2 / `systemMedium` | Heatmap de 30 días de UN hábito (automático = el de mejor racha, o elegido a mano en Ajustes), color del tag real. |
| Calendario del mes | `RecallyahCalendar` | 4×2 / `systemMedium` | Grilla del mes + "hoy" en aro accent + punto de evento, sin personaje. |
| Racha | `RecallyahStreak` | 4×2 / `systemMedium` | Racha de conexión (días distintos usando la app) + 7 puntos de la semana + gecko. |
| Eventos de hoy | `RecallyahTodayEvents` | 4×2 / `systemMedium` | Rutinas + hábitos + eventos de HOY (proyectados por `isScheduledOn`, no solo `item.date`), "hecho" real por completions. |

### Sistema de paleta compartido (`src/widgets/resolveWidgetPalette.ts`)

Resuelve el theme REAL de la app (`theme.ts` → `makeTheme(scheme, accentId)`)
a un objeto plano de hex, leyendo modo/acento guardados en SecureStore
(mismas claves que `ThemeMode.tsx`). Reemplazó una paleta "papel crema +
llama" inventada (`paperTheme.ts`, borrado esta ronda) que no tenía nada que
ver con el diseño real de la app. Todos los widgets (menos Status, que tiene
su propio catálogo de 25 temas de marca, ver §7) usan esta paleta.

### Fidelidad visual — decisiones ya tomadas (no volver a discutir)

- **Mapa del hábito**: color/tinta del tag = MISMO cálculo que `HabitRow`
  (`colorOfItem` con fallback a `item.tag` legado incluido a propósito,
  `tagInk`, no `tagCardInk`). Borde + "labio" inferior calcados de
  `HabitRow`. Sin textos/stats inventados (se sacó "hace 30 días/hoy" y
  doneCount/total que no existen en la pantalla de Hábitos real).
- **Calendario**: "hoy" = aro sin relleno en color accent (`dayToday` real:
  `borderWidth:1.5, borderColor:accent`, NO un círculo sólido). Punto de
  evento en accent (no naranja fijo). **Sin personaje** — el Calendario real
  de la app (`app/(tabs)/calendario.tsx`) no tiene ninguno.
  Días fuera de mes atenuados en color Y opacidad (iOS), solo color en
  Android (esa plataforma no soporta `opacity` como estilo).
- **Racha**: flame + texto de estado en `t.colors.streak`/`streakText`
  (mismos tokens que la fila de racha de `PetZone.tsx`). Mantiene el gecko
  (`gko_campeon`) porque la sección real de Racha (PetZone) lo tiene como
  protagonista — a diferencia del Calendario, acá SÍ hay personaje real que
  imitar.
- **Eventos de hoy**: `eventsToday()` ahora arma "hoy" IGUAL que
  `eventsForDate()` de `calendario.tsx` (`it.date ? it.date === key :
  isScheduledOn(it, wd)`) — antes solo miraba `item.date`, que deja afuera
  toda rutina/hábito recurrente (la mayoría del contenido real de "hoy"
  para la mayoría de usuarios). "Hecho" sale de `completionCountOf(...) >=
  timesPerDayOf(...)` — MISMO criterio que `ItemCard`, no de si ya pasó la
  hora (el criterio viejo, que quedó mal: un hábito sin marcar aparecía
  tachado apenas pasaba su hora, y uno marcado temprano seguía "pendiente"
  hasta que pasara la suya). Filas teñidas por tag con `tagCardInk` (no
  `tagInk` — ojo, es la función DISTINTA que usa `ItemCard`, no `HabitRow`).
  Indicador "hecho" = círculo relleno accent + check en `onAccent`, MISMO
  criterio que `CountCheck.tsx`.
- **Todos**: tipografía Bricolage Grotesque Bold (`"BricolageGrotesque-Bold"`
  en iOS — el PostScript name real del .ttf, NO
  `"BricolageGrotesque_700Bold"`, que es solo la convención de archivo del
  resto de la app), border+"labio" de cards igual que el resto de la app
  (`borderWidth:1, borderColor:border` sin tag / transparente con tag,
  `borderBottomWidth:3, borderBottomColor:cardLip` siempre visible), radios
  del sistema operativo (no forzados a mano salvo en Android, donde el
  launcher no impone uno propio).

### Tamaño de "Eventos de hoy"

Se pidió "un poco más alto si es viable" — **no se tocó**: iOS solo permite
tamaños de familia fijos (`systemSmall`/`Medium`/`Large`); pasar a
`systemLarge` casi duplicaría el alto, mucho más que "un poco". Si se quiere
retomar esto, es una decisión de producto aparte (cambiar de familia,
posiblemente con layout distinto), no un ajuste de padding.

---

## 4. Bugs reales encontrados y arreglados esta ronda

Todos verificados leyendo el código fuente instalado (Swift/TS de `@expo/ui`,
JS de `xcode`/`@expo/config-plugins`, `react-native-android-widget`), no
adivinados. Quedan documentados acá porque son el tipo de cosa que, si se
reintroduce sin querer al tocar los widgets más adelante, vuelve a romper
todo en silencio:

1. **ReferenceError en la extensión de iOS**: la función `"widget"` se
   extrae como texto fuente y se reevalúa en la extensión con scope
   limitado a `props`/`environment` — cualquier `const`/`import` de módulo
   referenciado ADENTRO tira `ReferenceError` ahí (no en la app). Todo lo
   dinámico se resuelve AFUERA (`WidgetSync.tsx`, JS normal) y se pasa como
   props primitivas; los literales fijos van inlineados dentro de la
   función "widget" misma, incluidos los helpers anidados (`DayCell`,
   `EventRow`).

2. **`frame({width/height, maxWidth/maxHeight})` en el mismo call**: si
   `width` o `height` vienen seteados, `FrameModifier` (en
   `ViewModifierRegistry.swift` de `@expo/ui`) usa el overload
   `.frame(width:height:alignment:)`, que **no tiene** `maxWidth`/`maxHeight`
   como parámetro — se ignoran en silencio. Fix: usar `minHeight`+`maxHeight`
   iguales (o `minWidth`+`maxWidth`) en vez de `height`/`width` exacto
   cuando también hace falta que se estire. Apareció DE NUEVO en el "labio"
   inferior de los 4 widgets nuevos al copiarlo entre archivos — arreglado,
   pero es el tipo de bug que vuelve si no se tiene el ojo entrenado.

3. **Orden de modifiers `aspectRatio` + `frame(width)`**: el array de
   `modifiers` se aplica en ESE orden como cadena — `aspectRatio` tiene que
   ir ANTES que `frame(width)` (aspectRatio = adentro/primero). Al revés, el
   sprite se estira.

4. **`@expo/ui` no soporta modifiers directo sobre `<Image>`** (solo
   `resizable`) — hay que envolver la Image en un `VStack`/`ZStack` con
   `frame`/`aspectRatio` puestos en el WRAPPER, no en la Image.

5. **`border()` vs `strokeBorder()`**: `border()` dibuja el RECTÁNGULO del
   frame (sirve para el borde de las cards); para un aro CIRCULAR (el
   "hoy" del Calendario, el check sin marcar de Eventos de hoy) hace falta
   `strokeBorder({shape:"circle", ...})`, que es shape-aware.

6. **Android — `react-native-android-widget`**:
   - No soporta `opacity` como estilo (no hay RemoteViews nativo para eso).
     Para atenuar celdas (heatmap) hay que mezclar el color a mano hacia el
     fondo (`mixHex`, en `RecallyahHabitMapWidget.android.tsx`).
   - No soporta `textDecorationLine` (sin tachado real) — "hecho" se
     distingue con color atenuado + peso normal, no con línea.
   - Los hijos DIRECTOS de un `OverlapWidget` (FrameLayout nativo) pierden
     su `margin` al agregarse al padre (la lib arma cada view con
     `LinearLayout.LayoutParams`, que `FrameLayout.generateLayoutParams()`
     descarta). Usar `padding`/`alignItems`/`justifyContent` en su lugar,
     nunca `margin` en un hijo directo de `OverlapWidget`.

7. **Plugin de fuente en iOS — bug de Xcode, encontrado recién en el build
   28 (ver [§6](#6-historial-de-builds-de-testflight))**: el helper
   `IOSConfig.XcodeUtils.addResourceFileToGroup` de `@expo/config-plugins`
   asume que el target destino YA TIENE una fase "Copy Bundle Resources" —
   si no la tiene (el caso de `ExpoWidgetsTarget`, que no empaqueta nada vía
   Xcode), la librería `xcode` cae en silencio a la PRIMERA fase
   "Resources" de TODO el proyecto, agregando el archivo al target de la
   APP en vez de a la extensión, con el path duplicado encima. Arreglado en
   `plugins/withWidgetFont.js` usando `project.addBuildPhase(...)` (crea la
   fase para el target puntual) en vez de ese helper. **Esto SÍ compiló
   bien en el build 28** — no es la causa de lo que falló en el device.

---

## 5. Archivos involucrados (mapa completo)

```
apps/mobile/
├── app.json                                   ← plugins expo-widgets / react-native-android-widget SACADOS
├── index.ts                                   ← registerWidgetTaskHandler gateado por WIDGETS_ENABLED
├── app/_layout.tsx                            ← WidgetSync/WidgetTutorialTrigger/Modal gateados
├── app/(tabs)/ajustes.tsx                     ← sección "Widgets" gateada
├── plugins/
│   ├── withWidgetFont.js                      ← empaqueta Bricolage Bold para ExpoWidgetsTarget (iOS+Android)
│   └── withUserScriptSandboxingFix.js         ← fix de Xcode 15+ sandboxing, acotado a ExpoWidgetsTarget
├── assets/widget-fonts/
│   └── BricolageGrotesque_700Bold.ttf         ← fuente de marca para los widgets
├── assets/widget/sprites/*.png                ← sprites (gecko/axolote) usados en Status/Racha
├── widgets/                                   ← COMPONENTES VISUALES (@expo/ui SwiftUI + react-native-android-widget)
│   ├── RecallyahStatusWidget.tsx / .android.tsx
│   ├── RecallyahHabitMapWidget.tsx / .android.tsx
│   ├── RecallyahCalendarWidget.tsx / .android.tsx
│   ├── RecallyahStreakWidget.tsx / .android.tsx
│   └── RecallyahTodayEventsWidget.tsx / .android.tsx
├── src/widgets/
│   ├── enabled.ts                             ← NUEVO — la bandera WIDGETS_ENABLED
│   ├── resolveWidgetPalette.ts                ← NUEVO — paleta real de la app (theme.ts) para los widgets
│   ├── resolveHabitMapWidget.ts               ← dominio de Mapa del hábito (+ selección manual en SecureStore)
│   ├── resolveCalendarWidget.ts               ← dominio de Calendario (sin cambios esta ronda)
│   ├── resolveStreakWidget.ts                 ← dominio de Racha (sin cambios de lógica, solo paleta en el consumidor)
│   ├── resolveTodayEventsWidget.ts            ← dominio de Eventos de hoy (reescrito: rutinas+hábitos+completions)
│   ├── resolveWidgetTheme.ts / themes.ts      ← catálogo de 25 temas de Status (sin tocar)
│   ├── negativeStateThrottle.ts               ← throttle de estados negativos de Status (sin tocar)
│   ├── itemColor.ts                           ← WIDGET_FALLBACK_COLOR eliminado (ya no se usa en ningún widget)
│   ├── copy.ts / deepLink.ts                  ← copy multi-idioma y deep links de los 5 widgets
│   ├── spriteAssets.ts / spriteAspect.ts      ← catálogo de sprites (gko_anotador sacado, ya no se usa)
│   ├── androidWidgetContent.ts                ← resolvers Android (snapshot opcional, paleta+deepLink mezclados)
│   ├── androidWidgetTaskHandler.android.tsx   ← handler headless de Android (switch por widgetName)
│   ├── WidgetSync.tsx / .android.tsx          ← puente app→widget, un pushXWidget() por widget
│   └── paperTheme.ts                          ← BORRADO esta ronda (paleta inventada, reemplazada por resolveWidgetPalette)
├── src/features/widgets/
│   ├── HabitWidgetPickerSheet.tsx             ← NUEVO — selector "qué hábito mostrar" en Ajustes (estilo card/actionRow real)
│   ├── WidgetTutorialTrigger.tsx / Modal.tsx  ← tutorial "cómo agregar el widget" (solo iOS, sin cambios esta ronda)
│   └── tutorialStore.ts                       ← store del tutorial (sin cambios)
└── src/i18n/locales/{es,en,fr,de,pt-BR}/widgets.ts   ← copy de Ajustes (fila de selección de hábito agregada ronda anterior)
```

---

## 6. Historial de builds de TestFlight (esta ronda)

Los tres intentos de esta sesión, para no repetir diagnóstico si algo de
esto vuelve a aparecer:

| Build | Resultado | Causa |
|---|---|---|
| 26 | Falló | Red: `ECONNRESET` subiendo el tarball del proyecto a mitad de camino (134/163 MB). Transitorio, sin relación con el código. |
| 27 | Falló | Xcode: `The file "BricolageGrotesque_700Bold.ttf" couldn't be opened` — bug real del plugin de fuentes, ver [§4.7](#4-bugs-reales-encontrados-y-arreglados-esta-ronda). Diagnosticado bajando el log CRUDO de Xcode (`eas build:view <id> --json` → `artifacts.xcodeBuildLogsUrl`, un `.txt` comprimido en Brotli en Google Cloud Storage — `curl` normal no lo descomprime solo, hace falta `zlib.brotliDecompressSync` de Node o `curl --compressed` con soporte brotli). El dashboard de Expo NO es accesible sin sesión de browser, así que esta es la única vía para ver el log real desde la terminal. |
| **28** | **Compiló y subió a TestFlight** | Fix del plugin de fuentes aplicado. `eas submit` confirmó "Submitted your app to Apple App Store Connect!". Apple lo procesó. **Acá es donde David probó en el device y decidió desactivar** — sin más detalle registrado en esta conversación sobre el síntoma. |

Comandos usados (quedan acá por si hace falta repetir el diagnóstico):

```bash
cd apps/mobile
npx eas-cli@latest build --platform ios --profile production --non-interactive
npx eas-cli@latest submit --platform ios --latest --non-interactive
npx eas-cli@latest build:view <buildId> --json   # trae artifacts.xcodeBuildLogsUrl
```

Para bajar y descomprimir el log de Xcode de un build fallido:

```bash
curl -s -D headers.txt "<xcodeBuildLogsUrl>" -o xcode-build.log
node -e "
  const fs = require('fs'), zlib = require('zlib');
  fs.writeFileSync('xcode-build-decoded.txt', zlib.brotliDecompressSync(fs.readFileSync('xcode-build.log')));
"
grep -n "error:" xcode-build-decoded.txt
```

---

## 7. Lo que NO se tocó esta ronda (fuera de alcance, sigue como estaba)

- **`RecallyahStatusWidget`** (el widget 2×2 original, catálogo de 25 temas
  gecko/axolote/legendario): no se tocó su diseño ni su lógica. Se desactivó
  igual que los otros 4 porque está en el mismo plugin `expo-widgets`.
- **`resolveWidgetTheme.ts`, `themes.ts`, `negativeStateThrottle.ts`**: sin
  cambios.
- **Configuración nativa del widget** (elegir CUÁL hábito mostrar en Mapa
  del hábito): se resolvió por Ajustes (`HabitWidgetPickerSheet`), NO por
  configuración nativa long-press — decisión tomada porque `expo-widgets`
  (iOS) no soporta listas de opciones dinámicas (`AppEntity`/`EntityQuery`),
  solo enums fijos conocidos en build time. Si algún día se resuelve, esto
  se puede migrar a configuración nativa real y sacar la fila de Ajustes.
- **Widgets configurables/interactivos** (togglear un hábito desde el
  widget, sumar un contador sin abrir la app): fuera de alcance desde el
  planteo original (`WIDGETS.md` §10-11, App Intents en iOS 17+, no
  construido).

---

## 8. Estado del working tree (todo sin commitear)

**Nada de esta ronda (redesign de Fase 1/2/3 + los 3 fixes de la revisión
final + el fix del plugin de fuentes + esta desactivación) está commiteado.**
Todo vive en el working tree desde que arrancó esta sesión. `git status`
al momento de escribir este documento:

```
 M apps/mobile/app.json
 M apps/mobile/app/(tabs)/ajustes.tsx
 M apps/mobile/app/_layout.tsx
 M apps/mobile/index.ts
 M apps/mobile/plugins/withWidgetFont.js
 M apps/mobile/src/i18n/locales/{de,en,es,fr,pt-BR}/widgets.ts
 M apps/mobile/src/widgets/WidgetSync.android.tsx
 M apps/mobile/src/widgets/WidgetSync.tsx
 M apps/mobile/src/widgets/androidWidgetContent.ts
 M apps/mobile/src/widgets/androidWidgetTaskHandler.android.tsx
 M apps/mobile/src/widgets/itemColor.ts
 D apps/mobile/src/widgets/paperTheme.ts
 M apps/mobile/src/widgets/resolveHabitMapWidget.ts
 M apps/mobile/src/widgets/resolveTodayEventsWidget.ts
 M apps/mobile/src/widgets/spriteAspect.ts
 M apps/mobile/src/widgets/spriteAssets.ts
 M apps/mobile/widgets/Recallyah{Calendar,HabitMap,Streak,TodayEvents}Widget.tsx / .android.tsx
?? apps/mobile/src/features/widgets/HabitWidgetPickerSheet.tsx
?? apps/mobile/src/widgets/enabled.ts
?? apps/mobile/src/widgets/resolveWidgetPalette.ts
?? apps/mobile/WIDGETS-HANDOFF.md (este archivo)
```

**Recomendación** (no ejecutada — David decide): commitear este estado tal
cual, con un mensaje que dilo dos cosas separables ("redesign de fidelidad
visual de los 4 widgets nuevos" + "desactivación temporal, ver
WIDGETS-HANDOFF.md"), para no perder el trabajo si se pisa el working tree
sin querer. `tsc --noEmit` está limpio con todo esto adentro (verificado
justo antes de escribir este documento).

---

## 9. Siguiente sesión — por dónde arrancar

1. Preguntar/confirmar el síntoma exacto visto en el device con el build 28
   (§1) — sin esto, no hay diagnóstico posible.
2. Si el síntoma es nuevo (no uno de los ya documentados en §4), repetir el
   patrón que funcionó en toda esta ronda: leer el código FUENTE instalado
   (`node_modules/@expo/ui`, `node_modules/.pnpm/xcode@.../lib/pbxProject.js`,
   `node_modules/react-native-android-widget`) en vez de adivinar, y bajar
   el log crudo de Xcode con el método de §6 si el build vuelve a fallar.
3. Si el síntoma es visual (colores/layout que no matchean lo esperado),
   contrastar contra §3 (las decisiones de fidelidad ya tomadas) antes de
   rediseñar de cero.
4. Decidir si vale la pena seguir invirtiendo en esto ahora o dejarlo
   pausado más tiempo — no es una funcionalidad crítica para el lanzamiento
   (a diferencia de Pro/pagos, que si tiene pendientes bloqueantes, ver
   memoria del proyecto).
