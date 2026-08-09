# Widget de racha 2×2 (iOS) — estado

> Primera pasada, solo iOS (Android con `react-native-android-widget` queda
> para después). Spec: `WIDGETS.md` (raíz del monorepo). Plan original:
> `C:\Users\david\.claude\plans\tender-imagining-rivest.md`.

## Bug de build iOS: openiap/StoreKit (2026-08-04), sin relación con los widgets

El build `development` (`ab97e259`) falló en Xcode, NO en el código de los
widgets — es un bug de compilación en `openiap` (dependencia nativa de
`expo-iap`, pinneada a `2.3.0` vía `openiap-versions.json`). Investigado
leyendo el log real de EAS (`eas-cli build:view --json`, log Brotli-comprimido
— hace falta `curl --compressed`, no `curl -L` a secas) y el repo
`hyodotdev/openiap` en GitHub (`gh api`), no adivinado:

- `ios/Pods/openiap/packages/apple/Sources/Helpers/StoreKitTypesBridge.swift`
  gatea código de StoreKit 2 nuevo (iOS 26.4+: "suscripción con compromiso de
  12 meses" — `PricingTerms`, `BillingPlanType`, `commitmentInfo`) detrás de
  `#if compiler(>=6.3)`.
- En el Xcode que usa EAS Build, el compilador ya reporta `>=6.3` pero el SDK
  todavía no define esos símbolos → falla la compilación.
- Confirmado en GitHub (issues #216/#217 + historial de commits del archivo):
  openiap viene subiendo ese umbral de `6.3` a `6.4` archivo adentro, commit a
  commit — la mayoría de los guards de esa MISMA función ya dicen `>=6.4`,
  pero justo los que rompen acá (`PricingTerms`, `BillingPlanType`,
  `commitmentInfo`, ~9 ocurrencias) seguían en `6.3` incluso en `main` al
  momento de mirar. No es un bug nuestro ni algo que haya que esperar a que
  se resuelva solo — nada de esto lo usa la app (Pro/IAP construido pero sin
  productos configurados, ver memoria).

**Fix** (v2, corregido tras un build fallido): `apps/mobile/plugins/
withOpeniapStoreKitFix.js` (config plugin local, registrado en `app.json`).

La primera versión creaba su PROPIO `post_install do |installer| ... end`
independiente (vía `withPodfile` + `mergeContents`) asumiendo que CocoaPods
compone varios bloques sin problema — resultó ser incorrecto: expo-widgets ya
inyecta el suyo (`expo_widgets_post_install`, en `plugin/src/ios/
withPodsLinking.ts` del paquete) y el build falló por Podfile con múltiples
`post_install`. Corregido para usar el MISMO mecanismo que expo-widgets usa
consigo mismo: `withDangerousMod(['ios', ...])` leyendo/escribiendo el
`Podfile` directo del disco, insertando el fix DENTRO del `post_install` que
ya exista (con un marcador para no duplicar en reruns de prebuild) en vez de
crear uno nuevo — funciona sin importar si corre antes o después del de
expo-widgets (verificado con una simulación local de ambos órdenes: en los
dos casos queda un solo bloque `post_install`, con el fix adentro).

Verificado localmente (sin Mac, `expo prebuild --platform ios` no genera
nada en Windows): el anchor de texto (`post_install do |installer|`) y la
lógica de reemplazo se probaron aislados con un Podfile de prueba realista,
simulando correr antes Y después de expo-widgets — en ambos casos queda
exactamente un `post_install`, con el fix adentro, e idempotente. Lo que NO
se pudo probar sin Mac: que `withDangerousMod` efectivamente lo aplique
dentro del pipeline real de `expo prebuild` — mismo límite que el resto de
este trabajo.

**Pendiente**: confirmar en el próximo build de EAS que este fix alcanza (si
`gsub` no encuentra ninguna ocurrencia porque openiap ya lo arregló río
arriba para cuando se lea esto, el `if patched != original` hace que sea un
no-op inofensivo, no un error).

## Estado del commit

**Nada de esto está commiteado a propósito** — decisión explícita de David del
2026-08-03, para no mezclar el widget con el commit de i18n (`8f7646c`) que sí
se subió. Sigue tal cual en el working tree, sin trackear:

```
 M apps/mobile/app.json                          ← plugin expo-widgets
?? apps/mobile/assets/widget/sprites/ (32 PNG)
?? apps/mobile/src/widgets/ (5 archivos)
?? apps/mobile/widgets/RecallyahStatusWidget.tsx
?? recalia-widgets-2x2.html
?? WIDGETS.md
```

`apps/mobile/package.json` y `pnpm-lock.yaml` **si** llevan las 4 dependencias
del widget commiteadas (`expo-widgets`, `@expo/ui`, `expo-file-system`,
`expo-asset`) — no se pudieron separar limpio del `package.json`/lockfile sin
forzar una re-resolución completa del monorepo (ver nota en el historial de
chat del 2026-08-03). O sea: **las dependencias sí están en el commit, el
código que las usa no.**

## Qué está hecho

| Pieza | Archivo | Estado |
|---|---|---|
| Sprites | `assets/widget/sprites/*.png` (32) | Extraídos del ZIP que pasó David (`sprites_png/`), verificados byte a byte (SHA1) contra el ZIP y contra `widgets_png/` (para confirmar que NINGUNO es el compuesto horneado). 28 documentados en spec §7 + 4 sin documentar (`rana_diploma`, `rana_hamaca`, `rana_lentes`, `rana_pulgar`) — presentes pero sin tema asignado en `themes.ts`. |
| Catálogo de temas | `src/widgets/themes.ts` | 26 temas, colores + halo (extraídos del HTML de referencia) + copy de ejemplo. Contraste peor caso `leg_marmol` 4.85:1 — coincide con lo que dice WIDGETS.md §4. |
| Lógica de resolución | `src/widgets/resolveWidgetTheme.ts` | 8 ramas de la sección 6. **Un ajuste de orden real sobre el spec**: `gko_noche` (rama 7) se evalúa antes que dayComplete/restDay/sinDatos (ramas 3/4/6), porque en el orden literal del doc esas tres son sub-casos de la misma condición y `gko_noche` nunca se alcanzaba. Rama 8 (`rana_asoma`) es un fallback defensivo, hoy inalcanzable por diseño. |
| Throttle de estados negativos | `src/widgets/negativeStateThrottle.ts` | Máx. 2/semana. Se corrigió un bug de doble conteo (la entrada "ahora" + la proyección de las 22:00 contaban el mismo día dos veces). |
| Sprites en Metro | `src/widgets/spriteAssets.ts` | Un `require()` por sprite EN USO (26, no 32 — los 6 sin tema no se bundlean). |
| Componente del widget | `widgets/RecallyahStatusWidget.tsx` | SwiftUI-en-JS (`@expo/ui/swift-ui`). Verificado contra el código fuente REAL instalado (56.0.24/56.0.25, no solo docs): `widgetURL`, `Rectangle`, `foregroundStyle` con gradiente, `Image.uiImage` (URI, no `require()`) todos confirmados. |
| Puente app→widget | `src/widgets/WidgetSync.tsx` | Copia sprites a `widgetsDirectory` una vez, arma `WidgetState` del snapshot, llama `resolveWidgetTheme` + throttle, `updateTimeline` con 1-2 entradas (ahora + 22:00 si falta). Montado en `app/_layout.tsx` junto a `AppDaySync` (esa línea también quedó fuera del commit). |
| Deps + plugin | `package.json` / `app.json` | `expo-widgets@sdk-56` (56.0.25), `@expo/ui@sdk-56` (56.0.24), `expo-file-system` (~56.0.8), `expo-asset` (~56.0.21). Plugin con `groupIdentifier: group.com.recallyah.app.widget`, `contentMarginsDisabled: true`. `expo config --type public` resuelve OK (entitlement de App Group confirmado). |

## Checklist de aceptación (WIDGETS.md §9)

| # | Criterio | Estado |
|---|---|---|
| 1 | Personaje arranca en 38% en los 26 temas | ⏳ pendiente de device |
| 2 | Copy ≤24 car., no corta / no pasa de 2 líneas | ✅ verificado (máx real 21 car. estático, 20 car. el peor caso dinámico `axo_senal` hasta N=99) — el wrap visual real igual queda pendiente de device |
| 3 | Contraste ≥4.5:1 en los 26 temas | ✅ verificado con fórmula WCAG real, peor caso `leg_marmol` 4.85:1 |
| 4 | Se ve bien con Texto más grande al 130% | ⏳ pendiente de device |
| 5 | `resolveWidgetTheme` tiene tests unitarios | ❌ no cumplido — no hay runner de tests en ningún paquete del monorepo (decisión previa del proyecto). Se verificaron las 8 ramas a mano con un script descartable, no hay suite. Pendiente decidir si se monta Jest. |
| 6 | Cambio de estado se refleja en <60s | ⏳ pendiente de device (depende del scheduler de WidgetKit) |
| 7 | Sin llamadas de red desde el widget | ✅ verificado (grep sin resultados en el componente) |
| 8 | Modo oscuro no altera los fondos | ✅ verificado por código (nunca se lee `colorScheme`); confirmación visual pendiente de device |

## Siguiente paso

`npx expo prebuild --platform ios` en `apps/mobile` + build de development
(EAS o `expo run:ios`) — el TestFlight actual no tiene el módulo nativo. Ver
mensaje de chat del 2026-08-03 para los pasos exactos.

## Onboarding de activación (2026-08-03, misma sesión — sin commitear)

El widget en sí (arriba) ya estaba cerrado; faltaba que alguien se entere de
que existe. Agregado, TODO sin commitear (mismo motivo que el resto):

| Pieza | Archivo | Qué hace |
|---|---|---|
| Store del tutorial | `src/features/widgets/tutorialStore.ts` | zustand `open/show/hide` + `showWidgetTutorial()` imperativo — mismo patrón que `useProModal`. Exporta también `WIDGET_TUTORIAL_SEEN_KEY` (SecureStore), única fuente para no duplicar la clave. |
| Trigger automático | `src/features/widgets/WidgetTutorialTrigger.tsx` | Al 5º día DISTINTO de uso (`incubationDayCount(appDays)`, no la racha consecutiva), UNA vez. Solo `Platform.OS === "ios"`. Gateado por `useSkeletonWindowOpen` (mismo orden de arranque que RemindersSync/GeckoLayer). Marca "visto" recién al CERRARSE el modal, no al detectar la condición. |
| Modal del tutorial | `src/features/widgets/WidgetTutorialModal.tsx` | 4 pasos estilo lección de Duolingo (mantener presionado → tocar + → buscar «Recallyah» → agregar), ícono grande + barra de progreso + transición con reanimated (fade/slide + pop de resorte), respeta `useReducedMotion`. Último paso usa `assets/motivational/lagarto5.png` (asset YA existente, no arte nuevo). `<Modal presentationStyle="fullScreen" animationType="slide">`, sin previews de widget falsos. |
| Fila en Ajustes | `app/(tabs)/ajustes.tsx` | Sección "WIDGETS" (solo iOS) entre Idioma y Preferencias, reabre el mismo modal vía `showWidgetTutorial()`. |
| Mount en root | `app/_layout.tsx` | `<WidgetTutorialTrigger/>` junto a `AppDaySync`/`WidgetSync`; `<WidgetTutorialModal/>` junto a `ProUpgrade`. |
| i18n | `src/i18n/locales/{es,en,fr,de,pt-BR}/widgets.ts` + sus `index.ts` | Los 5 idiomas que ya soporta la app. Reusa `common.continuar`/`dialog.entendido`/`common.cerrar` en vez de duplicar. |

Verificado: `npx tsc --noEmit` limpio. **Pendiente de device**: que el trigger
dispare de verdad al 5º día (no probado con datos reales), y que el modal se
vea bien en pantalla chica / con "Texto más grande" activado.

## Bug: widget en negro (iOS) — investigado y arreglado 2026-08-04

Al probar el build 13 en TestFlight, tanto la vista previa en la galería de
widgets como el widget recién agregado (con sesión iniciada) se veían **negro
sólido**, sin degradado ni personaje.

**Causa raíz** (confirmada leyendo el Swift/TS fuente de `expo-widgets@56.0.25`
instalado en `node_modules`, no adivinada):

1. WidgetKit invoca `placeholder()` (vista previa de la galería) y la primera
   `getSnapshot()` (recién agregado, antes de que la app haga su primer
   `updateTimeline`) con `props: nil` → `WidgetsEntryView.swift` los pasa como
   `entry.props ?? [:]`, o sea un objeto VACÍO.
2. `RecallyahStatusWidgetComponent` hacía `getWidgetTheme(props.themeId)` de
   entrada — con `themeId` undefined, `getWidgetTheme` **tira** (`if (!theme)
   throw new Error(...)`).
3. La excepción rompe el render ANTES de llegar a `containerBackground(...)`.
   En build de release, `expo-widgets` compila afuera su pantalla de error
   roja (`#if DEBUG` en `DynamicView.swift`) y cae a `EmptyView()` — sin
   ningún fondo propio, WidgetKit rellena con negro.

**Fix** (`src/widgets/themes.ts`): nueva `getWidgetThemeOrDefault(id)` que
cae a `rana_asoma` (el mismo fallback defensivo que ya usaba la rama 8 de
`resolveWidgetTheme`) en vez de tirar. Aplicada en los DOS componentes
visuales (`widgets/RecallyahStatusWidget.tsx` iOS y `.android.tsx`), con
`copy` también defaulteando a `theme.copy` cuando no llega. `getWidgetTheme`
(la que tira) se dejó intacta para el resto de los usos (WidgetSync,
resolveWidgetTheme) — ahí un id desconocido sigue siendo un bug real que no
conviene silenciar.

Nota aparte, todavía sin resolver: el log del build 13 mostró `Skipping
capability identifier syncing because the current Apple authentication
session is not using Cookies` — la App Group `group.com.recallyah.app.widget`
puede no estar sincronizada de verdad en el portal de Apple. No debería ser la
causa de ESTE bug (el placeholder no depende del App Group), pero sigue siendo
necesaria para que `WidgetSync` le escriba datos reales al widget una vez
agregado — David está corriendo `eas credentials` interactivo para forzarlo.

**Pendiente**: rebuild + resubmit a TestFlight con este fix, y confirmar en
device que el widget ya no se ve negro (ni en la galería ni agregado).

### Depuración por etapas (2026-08-04)

El diagnóstico mínimo (cuadro verde "OK", sin gradiente/clipShape/widgetURL/
props/halo/Image) se probó en device y **se confirmó que renderiza bien** —
la integración con `expo-widgets` y la extensión andan. El bug está adentro
del componente real, en alguna pieza que ese diagnóstico no tenía.

`widgets/RecallyahStatusWidget.tsx` ahora tiene **6 funciones "widget"
separadas** (`Stage1`...`Stage6`), cada una agregando UNA pieza más sobre la
anterior, con forma JSX fija (nada de if/else ramificando el árbol dentro de
una misma función "widget" — no está probado que ese transform lo soporte, y
una rama que no compile sería ruido, no señal). La única "elección" es la
constante `DEBUG_STAGE` al principio del archivo, que es JS plano fuera de
cualquier función "widget": cambiarla, `expo prebuild` + build de development
(o EAS), instalar, y mirar **dos momentos** por etapa — la vista previa en la
galería (props vacío, recién agregado) y después de abrir la app una vez
(WidgetSync empuja datos reales).

| Etapa | Qué agrega sobre la anterior |
|---|---|
| 1 | Rectangle + gradiente lineal (colores fijos), sin clipShape/widgetURL/layout real/props. |
| 2 | + `clipShape("containerRelativeShape")` + `widgetURL` (fijo, no depende de props). |
| 3 | + layout real de dos zonas (VStack/ZStack anidados, `frame`/`padding`/`lineLimit`), copy/colores todavía FIJOS. |
| 4 | + lectura dinámica de props vía `getWidgetThemeOrDefault(props.themeId)` — el código que ORIGINALMENTE tiraba con `getWidgetTheme` antes del fix. |
| 5 | + halo (`Circle`). |
| 6 | + `Image(uiImage: props.spriteUri)` — paridad completa con el componente real. Si solo esta etapa falla, sospechoso: el Image o la URI del sprite en el App Group (ver nota de arriba sobre si `group.com.recallyah.app.widget` está bien sincronizado en Apple). |

Backups de referencia (diagnóstico confirmado OK + componente real completo)
guardados en el scratchpad de esta sesión. `npx tsc --noEmit` limpio en las
6 etapas.

**Para minimizar builds** (cada uno tarda demasiado para ir de a una etapa):
`DEBUG_STAGE = 4` directo (salta 2/3, que son de bajo riesgo — modificadores
simples y layout estático) para validar de un tiro clipShape+widgetURL+layout
real+lectura dinámica del tema. Si etapa 4 anda, seguir con `DEBUG_STAGE = 6`
(salta 5) para validar halo+Image/sprite juntos. Solo si alguna de las dos
falla vale la pena volver a probar las etapas intermedias que saltee, para
aislar cuál pieza específica de ese grupo es la culpable.

**RESOLUCIÓN (2026-08-05)**: Etapa 6 confirmada en negro; Etapa 4/5 (sin
Image) OK. Causa raíz encontrada por lectura de fuente, no por más builds:
`ViewModifierRegistry.applyImageModifier` en `@expo/ui@56.0.24` (la versión
que realmente linkea `apps/mobile` — confirmado con el symlink de
`node_modules`, no la 56.0.21 que aparece primero en el store pnpm) solo
implementa el case `"resizable"`; cualquier otro modifier puesto directo
sobre `<Image>` — `frame`, `aspectRatio`, etc. — cae en el `default: return
image` y se descarta en silencio (`ViewModifierRegistry.swift:1509-1527`).
Confirmado también contra `@expo/ui@57.0.9` (última estable en npm): mismo
switch, mismo único case — no es cuestión de actualizar el paquete.
Etapa 6b (mismo Image pero con `frame`/`aspectRatio` movidos a un `VStack`
envolvente en vez de puestos en la Image — `VStackView` sí pasa por el
camino genérico de modifiers que sí soporta ambos) **confirmada OK en
device**. Patrón propagado a `RecallyahEventsWidget.tsx` y a la versión
final (no debug) de `RecallyahStatusWidget.tsx`; andamiaje de
`DEBUG_STAGE`/Stage1-6b eliminado. Aspect ratio real por sprite (para no
estirar los que no son cuadrados, p.ej. `rana_asoma` 228×52) en
`src/widgets/spriteAssets.ts` → `SPRITE_ASPECT_RATIOS`.

## Widget 4×2 "Próximo evento" (2026-08-04, ronda de widgets funcionales)

Primer concepto de los 4 explorados en la ronda de widgets funcionales
(sección 11 de WIDGETS.md) — el rotador de eventos, elegido por ser de solo
lectura (no necesita App Intents como el cuadro de hábitos o el contador
rápido). Reutiliza el sistema de diseño real (`theme.ts`, no el catálogo de
temas gecko) y el sprite `gko_atento` (ya extraído, hoy sin disparador). Todo
sin commitear, mismo criterio que el resto.

| Pieza | Archivo | Qué hace |
|---|---|---|
| Dominio puro | `src/widgets/resolveEventsWidget.ts` | `eventsToday()` filtra items con `date === hoy` no archivados y ordena con `byTime` (lens.ts); `resolveEventsWidget()` decide copy/timeLabel/fracción según cuántos eventos ya pasaron (`endTime ?? startTime` comparado como string contra la hora actual). Copy fijo en español, sin i18n — mismo criterio que `themes.ts` (el widget de racha tampoco pasa su copy por i18n). |
| Deep link | `src/widgets/deepLink.ts` | `EVENTS_WIDGET_DEEP_LINK` fijo a `/calendario` (no reusa `deepLinkFor`, que está atado a los `themeId` del otro widget). |
| Componente iOS | `widgets/RecallyahEventsWidget.tsx` | SwiftUI `systemMedium` (4×2). Fondo navy real (`lightTheme.colors.accent/accentHover`, no el catálogo gecko) + "labio" 3D inferior (`accentDeep`, mismo recurso que `Button.tsx`). `HStack`: columna de texto (eyebrow + evento + hora + "N/M hoy") + gecko `gko_atento` anclado a la derecha. Confirmado contra `@expo/ui/build/swift-ui` instalado que `HStack`/`Spacer`/`Divider`/`frame`/`padding`/etc. existen; **no se usó `Gauge`** (existe y daría el anillo de progreso del mockup, pero sin evidencia de que el puente de `expo-widgets` lo soporte dentro de una extensión real — no se quiso sumar riesgo dado el bug en negro reciente). Fracción como texto, no anillo. |
| Componente Android | `widgets/RecallyahEventsWidget.android.tsx` | Mismo layout con `FlexWidget`/`TextWidget`/`ImageWidget`/`OverlapWidget`, recalculado contra el `width`/`height` real de la instancia — mismo patrón que `RecallyahStatusWidget.android.tsx` (incluido el radio de esquina hardcodeado, misma inconsistencia con WIDGETS.md sección 8 que ya tenía el otro widget). |
| Wiring iOS | `src/widgets/WidgetSync.tsx` | `pushEventsToWidget()`: una entrada de timeline por cada evento restante de hoy, programada en su `endTime ?? startTime` (momento exacto en que `resolveEventsWidget` pasa al siguiente) — así rota solo sin abrir la app, sin depender de un corte fijo como el de las 22:00 del widget de racha. |
| Wiring Android | `src/widgets/androidWidgetContent.ts`, `androidWidgetTaskHandler.android.tsx`, `WidgetSync.android.tsx` | `resolveAndroidEventsContent()` (mismo patrón: snapshot opcional, fetch propio en el proceso headless). El task handler headless pasó de filtrar por un solo `WIDGET_NAME` a un switch por nombre (`RecallyahStatus` / `RecallyahEvents`). |
| Config nativa | `app.json` | Segundo widget en ambos plugins: `supportedFamilies: ["systemMedium"]` (iOS), `targetCellWidth: 4, targetCellHeight: 2` (Android). |

**Verificado**: `npx tsc --noEmit` limpio. Las ramas de `resolveEventsWidget`
se probaron a mano (0 eventos / ninguno pasado / parcial / todos pasados /
evento sin `endTime` / excluye otro día-archivado-hábito) con un script
descartable — no se pudo importar el archivo real con `tsx` en Node plano
(su cadena de imports pasa por `domain/dates.ts` → `i18n/config.ts` →
`expo-localization` → `react-native`, con sintaxis Flow que solo Metro/Babel
transforma), así que el script reimplementó la misma lógica línea por línea
en vez de importarla — confirma el algoritmo, no que el archivo compile (eso
ya lo cubre `tsc`).

**Pendiente, igual que el resto de los widgets**: no hay forma de confirmar
el layout real (SwiftUI/Android) sin `expo prebuild` + build de development o
EAS y probar en dispositivo.

**Siguiente concepto** (de a uno por vez, según lo acordado): cuadro de
hábitos o contador rápido — ambos necesitan App Intents (iOS 17+) para
togglear/sumar, a diferencia de este.

## 2026-08-09 — Widgets DESACTIVADOS

Después de construir los 4 widgets 4×2 (Mapa del hábito, Calendario, Racha,
Eventos de hoy) con fidelidad al diseño real de la app y subir un build a
TestFlight que compiló sin errores, seguían sin andar bien en el device — se
desactivaron los 5 widgets (iOS y Android) hasta poder retomarlos con más
tiempo. Estado completo, inventario de archivos, bugs encontrados/arreglados
y cómo reactivarlos: **`apps/mobile/WIDGETS-HANDOFF.md`**.
