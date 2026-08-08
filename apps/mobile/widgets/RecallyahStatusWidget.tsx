import { Circle, Image, Rectangle, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import {
  aspectRatio,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  padding,
  resizable,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

// ============================================================================
// DEPURACIÓN POR ETAPAS del bug del widget en negro (ver PROGRESS.md).
//
// El diagnóstico mínimo (containerBackground sólido + Text, sin gradiente,
// sin clipShape/widgetURL, sin props dinámicas, sin halo/Image) SE CONFIRMÓ
// verde/"OK" en device — la integración con expo-widgets y la extensión
// andan. El bug está DENTRO del componente real, en alguna de las piezas que
// el diagnóstico no tenía.
//
// Este archivo reintroduce esas piezas UNA POR UNA, cada una en su propia
// función "widget" con una forma FIJA (nada de if/else ramificando el árbol
// JSX dentro de una misma función — no está probado que ese transform lo
// soporte, y una rama que no compile sería ruido, no señal). El único punto
// de "elección" es la constante DEBUG_STAGE de más abajo, que es JS plano
// fuera de cualquier función "widget".
//
// CÓMO USAR: cambiar DEBUG_STAGE, `expo prebuild` + build de development
// (o EAS) + instalar, y mirar DOS momentos por etapa:
//   (a) la vista previa en la galería de widgets (recién agregado, ANTES de
//       abrir la app — acá `props` llega vacío, es el caso que originalmente
//       tiraba con `getWidgetTheme`)
//   (b) después de abrir la app una vez (WidgetSync empuja datos reales)
// Reportar en qué etapa (y en cuál de los dos momentos) vuelve a verse negro.
// Cada etapa muestra su número en el texto para confirmar qué versión se
// instaló.
//
// RESULTADO 2026-08-04 (ronda 1): Etapa 4 (clipShape+widgetURL+layout+
// lectura dinámica juntos) dio negro. Se aisló la Etapa 3 (layout solo, sin
// clipShape/widgetURL/tema) para separar "¿es el layout?" de "¿son las otras
// piezas?" — TAMBIÉN dio negro.
//
// RESULTADO 2026-08-04 (ronda 3): 3a (VStack pelado) OK en device; 3b (todo
// el resto del layout de una vez) dio NEGRO.
//
// ANÁLISIS ESTÁTICO 2026-08-04/05 (a pedido de David, en vez de seguir
// dividiendo en builds): se leyó el Swift instalado de @expo/ui@56.0.24
// (ViewModifierRegistry.swift:68-82, FrameModifier.body). El modifier
// `frame()` NO compone los dos overloads de SwiftUI — si `width`/`height`
// vienen seteados, usa `.frame(width:height:alignment:)` e IGNORA por
// completo `minWidth/maxWidth/minHeight/maxHeight/ideal*` aunque también se
// hayan pasado. La zona de copy del layout real hacía justo esa combinación
// prohibida: `frame({ height: COPY_ZONE_H, maxWidth: Infinity, alignment:
// "leading" })` — el `maxWidth: Infinity` nunca se aplicaba (ancho quedaba
// en `nil`, no en "expandir"). Se descartaron por código fuente: bridging de
// `Infinity` (JSCore vía JSValue, no JSON — sin guard de isFinite en
// expo-modules-core), `Children()` sobre children vacíos (ForEach normal,
// no rompe), y clipShape/containerRelativeShape (ya descartado ronda 2).
//
// FIX aplicado en las 4 copias de este frame (3b/4/5/6): `minHeight` +
// `maxHeight` iguales en vez de `height` exacto — así ningún campo exacto
// queda seteado, entra a la rama flexible de FrameModifier, y `maxWidth:
// Infinity` sí se aplica (min=max=COPY_ZONE_H sigue fijando el alto).
// DEBUG_STAGE vuelve a "3b" para probar el fix aislado (solo layout, sin
// tema/clipShape/widgetURL). Ver PROGRESS.md para el detalle completo.
//
// Etapas:
//   1  — Rectangle + gradiente lineal (colores fijos), ZStack plano, Text
//        centrado. Nada de clipShape/widgetURL/layout real/props.
//   2  — + clipShape("containerRelativeShape") + widgetURL (fijo, no
//        depende de props ni de deepLinkFor).
//   3a — + VStack pelado (sin modifiers) envolviendo el Text de Etapa 1.
//        CONFIRMADA OK en device (2026-08-04).
//   3b — 3a + TODO el resto del layout de una vez (ZStack inferior, los 3
//        frame, padding, lineLimit) — reconstruye la Etapa 3 completa
//        original. CONFIRMADA EN NEGRO en device (2026-08-04) — ahora con
//        el fix del frame() aplicado, a reprobar.
//   3c — 3a + SOLO el ZStack vacío como segundo hijo del VStack, sin
//        frame/padding/lineLimit. Sin usar por ahora (se volvió a 3b tras
//        el análisis estático).
//   4  — + lectura dinámica de props vía getWidgetThemeOrDefault(props.
//        themeId) para colores/copy/textColor, SOBRE clipShape+widgetURL+
//        layout — ESTE es el código que dio negro originalmente.
//   5  — + halo (Circle) cuando el tema lo tiene.
//   6  — + Image(uiImage: props.spriteUri) — paridad completa con el
//        componente real. Si esto es lo único que falla, el sospechoso es
//        el Image/la URI del sprite en el App Group compartido (ver nota en
//        PROGRESS.md sobre si `group.com.recallyah.app.widget` está bien
//        sincronizado en el portal de Apple).
// ============================================================================
const DEBUG_STAGE = "3b"; // <-- CAMBIAR ACÁ, rebuildear, probar, reportar.

// Constantes de WIDGETS.md sección 2 (idénticas al backup real).
const COPY_ZONE_H = 60;
const COPY_PADDING_X = 15;
const COPY_FONT_SIZE = 13;
const CHAR_MAX_WIDTH = 193;

// Campos YA RESUELTOS por WidgetSync.tsx (getWidgetTheme corre ahí, en JS
// normal) en vez de un `themeId` crudo: Stage4/5/6 llamaban
// getWidgetThemeOrDefault(props.themeId) DENTRO de la función "widget", que
// se reevalúa en la extensión con scope limitado a props/environment — eso
// tira ReferenceError ahí (posible causa real del bug del negro, no solo el
// frame() de la nota de más arriba). Fallback (props vacío, galería antes
// del primer updateTimeline) = tema por defecto rana_asoma, inlineado como
// literal en cada Stage — no se puede llamar getWidgetTheme tampoco para eso.
export type RecallyahStatusProps = {
  bgTop: string;
  bgBottom: string;
  textColor: string;
  copy: string;
  haloColor?: string;
  haloR?: number;
  spriteUri?: string;
};

// ---------------------------------------------------------------------------
// Etapa 1 — gradiente + Text plano. Colores fijos (axo_fuerza), sin depender
// de themes.ts ni de props.
// ---------------------------------------------------------------------------
function Stage1(_props: RecallyahStatusProps, _environment: WidgetEnvironment) {
  "widget";

  return (
    <ZStack
      alignment="center"
      modifiers={[containerBackground("#000000", "widget")]}
    >
      <Rectangle
        modifiers={[
          foregroundStyle({
            type: "linearGradient",
            colors: ["#8E2247", "#5A1130"],
            startPoint: { x: 0.5, y: 0 },
            endPoint: { x: 0.5, y: 1 },
          }),
          frame({ maxWidth: Infinity, maxHeight: Infinity }),
        ]}
      />
      <Text modifiers={[foregroundStyle("#FFFFFF"), font({ weight: "bold", size: 20 })]}>
        ETAPA 1
      </Text>
    </ZStack>
  );
}

// ---------------------------------------------------------------------------
// Etapa 2 — Etapa 1 + clipShape + widgetURL (literal fijo, no deepLinkFor).
// ---------------------------------------------------------------------------
function Stage2(_props: RecallyahStatusProps, _environment: WidgetEnvironment) {
  "widget";

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground("#000000", "widget"),
        clipShape("containerRelativeShape"),
        widgetURL("recallyah:///"),
      ]}
    >
      <Rectangle
        modifiers={[
          foregroundStyle({
            type: "linearGradient",
            colors: ["#8E2247", "#5A1130"],
            startPoint: { x: 0.5, y: 0 },
            endPoint: { x: 0.5, y: 1 },
          }),
          frame({ maxWidth: Infinity, maxHeight: Infinity }),
        ]}
      />
      <Text modifiers={[foregroundStyle("#FFFFFF"), font({ weight: "bold", size: 20 })]}>
        ETAPA 2
      </Text>
    </ZStack>
  );
}

// ---------------------------------------------------------------------------
// Etapa 3 AISLADA (2026-08-04): sub-etapas sobre el contenido EXACTO de
// Etapa 1 (mismo Rectangle/gradiente fijo) — nada de clipShape/widgetURL/
// tema dinámico en ninguna. Historial de la búsqueda (ver también el bloque
// grande al principio del archivo):
//   3a — + VStack "pelado" (sin modifiers) envolviendo el Text de Etapa 1.
//        OK en device.
//   3b — 3a + TODO el resto del layout de una vez (ZStack + 3 frame +
//        padding + lineLimit) = Etapa 3 completa original. NEGRO en device.
//   3c — 3a + SOLO el ZStack vacío (sin frame/padding/lineLimit) — bisección
//        en curso, ver su comentario local.
// ---------------------------------------------------------------------------
function Stage3a(_props: RecallyahStatusProps, _environment: WidgetEnvironment) {
  "widget";

  return (
    <ZStack
      alignment="center"
      modifiers={[containerBackground("#000000", "widget")]}
    >
      <Rectangle
        modifiers={[
          foregroundStyle({
            type: "linearGradient",
            colors: ["#8E2247", "#5A1130"],
            startPoint: { x: 0.5, y: 0 },
            endPoint: { x: 0.5, y: 1 },
          }),
          frame({ maxWidth: Infinity, maxHeight: Infinity }),
        ]}
      />

      <VStack spacing={0}>
        <Text modifiers={[foregroundStyle("#FFFFFF"), font({ weight: "bold", size: 20 })]}>
          ETAPA 3a — VStack
        </Text>
      </VStack>
    </ZStack>
  );
}

// Etapa 3b — búsqueda binaria (2026-08-04, ronda 3, a pedido de David: dejar
// de ir de a una llamada por build). 3a confirmada OK en device. Acá se
// agrega TODO el resto del bloque de layout de una sola vez (ZStack inferior,
// los 3 frame, el padding horizontal y lineLimit) — sigue sin tema dinámico,
// sin gradiente dinámico, sin widgetURL, sin clipShape. Nota: esto reconstruye
// exactamente la Etapa 3 completa original que ya dio negro, así que se
// espera que falle; el objetivo de correrla como "3b" es fijar el punto medio
// formal de la búsqueda binaria antes de partir el bloque.
//
// CONFIRMADO EN NEGRO en device (2026-08-04) — ver Stage3c para la
// bisección del bloque {ZStack, frame×3, padding, lineLimit}.
function Stage3b(_props: RecallyahStatusProps, _environment: WidgetEnvironment) {
  "widget";

  return (
    <ZStack
      alignment="center"
      modifiers={[containerBackground("#000000", "widget")]}
    >
      <Rectangle
        modifiers={[
          foregroundStyle({
            type: "linearGradient",
            colors: ["#8E2247", "#5A1130"],
            startPoint: { x: 0.5, y: 0 },
            endPoint: { x: 0.5, y: 1 },
          }),
          frame({ maxWidth: Infinity, maxHeight: Infinity }),
        ]}
      />

      <VStack spacing={0} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
        <VStack
          alignment="leading"
          modifiers={[
            // Inlineados a propósito: la función `layout` de expo-widgets se
            // reevalúa en la extensión con scope limitado a props/environment
            // — un `const` de módulo (COPY_ZONE_H etc.) tira ReferenceError ahí.
            frame({ minHeight: 60, maxHeight: 60, maxWidth: Infinity, alignment: "leading" }),
            padding({ horizontal: 15 }),
          ]}
        >
          <Text
            modifiers={[
              font({ weight: "bold", size: 13 }),
              foregroundStyle("#FFFFFF"),
              lineLimit(2),
            ]}
          >
            ETAPA 3b — resto del layout
          </Text>
        </VStack>

        <ZStack alignment="bottom" modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
          {null}
        </ZStack>
      </VStack>
    </ZStack>
  );
}

// Etapa 3c — REDEFINIDA (2026-08-04, ronda 4, tras confirmar 3b en negro):
// David pidió partir el bloque restante {ZStack, frame×3, padding,
// lineLimit} distinto a como se había preparado — acá va SOLO el ZStack
// vacío como segundo hijo del VStack "pelado" de 3a, sin frame, sin
// padding, sin lineLimit. Si esto anda, la siguiente ronda agrega
// frame+padding+lineLimit juntos. Si esto da negro, el culpable es el
// ZStack en sí o su composición (agregarlo como segundo hijo de un VStack).
function Stage3c(_props: RecallyahStatusProps, _environment: WidgetEnvironment) {
  "widget";

  return (
    <ZStack
      alignment="center"
      modifiers={[containerBackground("#000000", "widget")]}
    >
      <Rectangle
        modifiers={[
          foregroundStyle({
            type: "linearGradient",
            colors: ["#8E2247", "#5A1130"],
            startPoint: { x: 0.5, y: 0 },
            endPoint: { x: 0.5, y: 1 },
          }),
          frame({ maxWidth: Infinity, maxHeight: Infinity }),
        ]}
      />

      <VStack spacing={0}>
        <Text modifiers={[foregroundStyle("#FFFFFF"), font({ weight: "bold", size: 20 })]}>
          ETAPA 3c — + ZStack
        </Text>
        <ZStack alignment="bottom">{null}</ZStack>
      </VStack>
    </ZStack>
  );
}

// ---------------------------------------------------------------------------
// Etapa 4 — Etapa 3 + lectura dinámica de props vía getWidgetThemeOrDefault.
// Este es el código que ORIGINALMENTE tiraba con getWidgetTheme (props vacío
// -> themeId undefined) antes del fix a getWidgetThemeOrDefault — reintroduce
// exactamente ese camino para confirmar si el fix alcanza o si sigue roto.
// ---------------------------------------------------------------------------
function Stage4(props: RecallyahStatusProps, _environment: WidgetEnvironment) {
  "widget";

  // Fallback = tema por defecto (rana_asoma, WIDGETS.md sección 5) para el
  // caso de props vacío (galería / antes del primer updateTimeline).
  // Inlineado: no se puede llamar getWidgetThemeOrDefault acá.
  const bgTop = props.bgTop ?? "#2E5A6E";
  const bgBottom = props.bgBottom ?? "#132C3A";
  const textColor = props.textColor ?? "#FFFFFF";
  const copy = props.copy || "¿Qué toca hoy?";

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground("#000000", "widget"),
        clipShape("containerRelativeShape"),
        widgetURL("recallyah:///"),
      ]}
    >
      <Rectangle
        modifiers={[
          foregroundStyle({
            type: "linearGradient",
            colors: [bgTop, bgBottom],
            startPoint: { x: 0.5, y: 0 },
            endPoint: { x: 0.5, y: 1 },
          }),
          frame({ maxWidth: Infinity, maxHeight: Infinity }),
        ]}
      />

      <VStack spacing={0} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
        <VStack
          alignment="leading"
          modifiers={[
            // Inlineados a propósito (ver nota en Stage3b): const de módulo
            // dentro de "widget" tira ReferenceError en la extensión.
            frame({ minHeight: 60, maxHeight: 60, maxWidth: Infinity, alignment: "leading" }),
            padding({ horizontal: 15 }),
          ]}
        >
          <Text
            modifiers={[
              font({ weight: "bold", size: 13 }),
              foregroundStyle(textColor),
              lineLimit(2),
            ]}
          >
            {`ETAPA 4 — ${copy}`}
          </Text>
        </VStack>

        <ZStack alignment="bottom" modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
          {null}
        </ZStack>
      </VStack>
    </ZStack>
  );
}

// ---------------------------------------------------------------------------
// Etapa 5 — Etapa 4 + halo (Circle), cuando el tema lo tiene.
// ---------------------------------------------------------------------------
const WIDGET_REF = 158;

function Stage5(props: RecallyahStatusProps, _environment: WidgetEnvironment) {
  "widget";

  const bgTop = props.bgTop ?? "#2E5A6E";
  const bgBottom = props.bgBottom ?? "#132C3A";
  const textColor = props.textColor ?? "#FFFFFF";
  const copy = props.copy || "¿Qué toca hoy?";
  // Inlineado a propósito (ver nota en Stage3b): const de módulo dentro de
  // "widget" tira ReferenceError en la extensión. WIDGET_REF = 158.
  const haloDiameter = props.haloR ? (props.haloR * 2 * 158) / 200 : 0;

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground("#000000", "widget"),
        clipShape("containerRelativeShape"),
        widgetURL("recallyah:///"),
      ]}
    >
      <Rectangle
        modifiers={[
          foregroundStyle({
            type: "linearGradient",
            colors: [bgTop, bgBottom],
            startPoint: { x: 0.5, y: 0 },
            endPoint: { x: 0.5, y: 1 },
          }),
          frame({ maxWidth: Infinity, maxHeight: Infinity }),
        ]}
      />

      <VStack spacing={0} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
        <VStack
          alignment="leading"
          modifiers={[
            frame({ minHeight: 60, maxHeight: 60, maxWidth: Infinity, alignment: "leading" }),
            padding({ horizontal: 15 }),
          ]}
        >
          <Text
            modifiers={[
              font({ weight: "bold", size: 13 }),
              foregroundStyle(textColor),
              lineLimit(2),
            ]}
          >
            {`ETAPA 5 — ${copy}`}
          </Text>
        </VStack>

        <ZStack alignment="bottom" modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
          {props.haloColor && haloDiameter > 0 && (
            <Circle
              modifiers={[
                foregroundStyle(props.haloColor),
                frame({ width: haloDiameter, height: haloDiameter }),
              ]}
            />
          )}
        </ZStack>
      </VStack>
    </ZStack>
  );
}

// ---------------------------------------------------------------------------
// Etapa 6 — Etapa 5 + Image(uiImage: props.spriteUri). Paridad completa con
// el componente real (equivalente a RecallyahStatusWidget.full-backup.tsx).
// Si SOLO esta etapa se ve negra, el sospechoso es el Image / la URI del
// sprite en el App Group compartido (ver nota de PROGRESS.md sobre si
// `group.com.recallyah.app.widget` está bien sincronizado en Apple).
// ---------------------------------------------------------------------------
function Stage6(props: RecallyahStatusProps, _environment: WidgetEnvironment) {
  "widget";

  const bgTop = props.bgTop ?? "#2E5A6E";
  const bgBottom = props.bgBottom ?? "#132C3A";
  const textColor = props.textColor ?? "#FFFFFF";
  const copy = props.copy || "¿Qué toca hoy?";
  // Inlineados a propósito (ver nota en Stage3b): const de módulo dentro de
  // "widget" tira ReferenceError en la extensión. WIDGET_REF = 158, CHAR_MAX_WIDTH = 193.
  const haloDiameter = props.haloR ? (props.haloR * 2 * 158) / 200 : 0;

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground("#000000", "widget"),
        clipShape("containerRelativeShape"),
        widgetURL("recallyah:///"),
      ]}
    >
      <Rectangle
        modifiers={[
          foregroundStyle({
            type: "linearGradient",
            colors: [bgTop, bgBottom],
            startPoint: { x: 0.5, y: 0 },
            endPoint: { x: 0.5, y: 1 },
          }),
          frame({ maxWidth: Infinity, maxHeight: Infinity }),
        ]}
      />

      <VStack spacing={0} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
        <VStack
          alignment="leading"
          modifiers={[
            frame({ minHeight: 60, maxHeight: 60, maxWidth: Infinity, alignment: "leading" }),
            padding({ horizontal: 15 }),
          ]}
        >
          <Text
            modifiers={[
              font({ weight: "bold", size: 13 }),
              foregroundStyle(textColor),
              lineLimit(2),
            ]}
          >
            {`ETAPA 6 — ${copy}`}
          </Text>
        </VStack>

        <ZStack alignment="bottom" modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
          {props.haloColor && haloDiameter > 0 && (
            <Circle
              modifiers={[
                foregroundStyle(props.haloColor),
                frame({ width: haloDiameter, height: haloDiameter }),
              ]}
            />
          )}
          {props.spriteUri && (
            <Image
              uiImage={props.spriteUri}
              modifiers={[
                resizable(),
                aspectRatio({ contentMode: "fit" }),
                frame({ width: 193 }),
              ]}
            />
          )}
        </ZStack>
      </VStack>
    </ZStack>
  );
}

// Selección de etapa: JS plano, FUERA de cualquier función "widget" — no
// ramifica el árbol JSX en tiempo de build, solo elige cuál función ya
// compilada se registra.
const STAGE_COMPONENTS = {
  1: Stage1,
  2: Stage2,
  "3a": Stage3a,
  "3b": Stage3b,
  "3c": Stage3c,
  4: Stage4,
  5: Stage5,
  6: Stage6,
} as const;

export const RecallyahStatusWidget = createWidget<RecallyahStatusProps>(
  "RecallyahStatus",
  STAGE_COMPONENTS[DEBUG_STAGE],
);
