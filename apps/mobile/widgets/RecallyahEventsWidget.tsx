import { HStack, Image, Rectangle, Text, VStack, ZStack } from "@expo/ui/swift-ui";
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

// Sistema de diseño REAL de la app (WIDGETS.md sección 11), no un fondo
// inventado del mockup: navy de acento (mismo fill que el botón primario) con
// su "labio" 3D inferior, en vez del catálogo de gradientes gecko del widget
// de racha. Colores fijos de lightTheme (sin makeTheme ni useColorScheme): el
// widget no responde a modo oscuro ni al acento elegido por el usuario, igual
// decisión ya tomada para RecallyahStatusWidget (PROGRESS.md, criterio #8).
//
// Los valores de abajo están inlineados a propósito (no `import`/`const` de
// módulo): la función `layout` de expo-widgets se extrae como fuente y se
// reevalúa nativamente dentro de la extensión, con el scope limitado a
// `props`/`environment` — cualquier identificador externo (aunque compile
// bien en RN) revienta ahí con `ReferenceError`. Valores desde
// src/theme/theme.ts (lightTheme.colors) y src/widgets/deepLink.ts.

export type RecallyahEventsProps = {
  /** Nombre del próximo evento, o el copy de estado vacío/completo (resolveEventsWidget.ts). */
  copy: string;
  /** timeRange() del próximo evento; "" si no aplica (sin eventos, o todos pasados). */
  timeLabel: string;
  doneCount: number;
  total: number;
  /** file:// URI del sprite gko_atento ya copiado a widgetsDirectory (ver WidgetSync). */
  spriteUri?: string;
};

function RecallyahEventsWidgetComponent(props: RecallyahEventsProps, _environment: WidgetEnvironment) {
  "widget";

  // WidgetKit invoca este componente con `props` vacío para el placeholder de
  // la galería y la primera vista antes del primer updateTimeline — mismo
  // caso que el widget de racha (ver getWidgetThemeOrDefault en themes.ts).
  // Acá no hay catálogo que pueda tirar, pero igual conviene un fallback
  // explícito en vez de renderizar textos undefined.
  const copy = props.copy || "Sin eventos hoy";
  const total = props.total ?? 0;
  const doneCount = props.doneCount ?? 0;

  return (
    <ZStack
      alignment="bottom"
      modifiers={[
        containerBackground("#000000", "widget"),
        clipShape("containerRelativeShape"),
        widgetURL("recallyah:///calendario"),
      ]}
    >
      <Rectangle
        modifiers={[
          foregroundStyle({
            type: "linearGradient",
            colors: ["#22334a", "#1a2738"],
            startPoint: { x: 0, y: 0 },
            endPoint: { x: 1, y: 1 },
          }),
          frame({ maxWidth: Infinity, maxHeight: Infinity }),
        ]}
      />

      {/* "Labio" 3D inferior: mismo recurso sticker que Button.tsx (borde de fondo más marcado). */}
      <Rectangle modifiers={[foregroundStyle("#131d2b"), frame({ maxWidth: Infinity, height: 4 })]} />

      <HStack
        alignment="bottom"
        modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity }), padding({ all: 16 })]}
      >
        <VStack alignment="leading" spacing={4} modifiers={[frame({ maxWidth: Infinity, alignment: "leading" })]}>
          <Text modifiers={[font({ weight: "bold", size: 11 }), foregroundStyle("rgba(255, 255, 255, 0.7)")]}>
            PRÓXIMO EVENTO
          </Text>
          <Text modifiers={[font({ weight: "bold", size: 17 }), foregroundStyle("#ffffff"), lineLimit(1)]}>
            {copy}
          </Text>
          {props.timeLabel ? (
            <Text modifiers={[font({ weight: "semibold", size: 14 }), foregroundStyle("#ffffff")]}>
              {props.timeLabel}
            </Text>
          ) : null}
          {total > 0 ? (
            <Text modifiers={[font({ weight: "semibold", size: 12 }), foregroundStyle("rgba(255, 255, 255, 0.7)")]}>
              {`${doneCount}/${total} hoy`}
            </Text>
          ) : null}
        </VStack>

        {props.spriteUri && (
          <Image
            uiImage={props.spriteUri}
            modifiers={[resizable(), aspectRatio({ contentMode: "fit" }), frame({ width: 92 })]}
          />
        )}
      </HStack>
    </ZStack>
  );
}

export const RecallyahEventsWidget = createWidget<RecallyahEventsProps>(
  "RecallyahEvents",
  RecallyahEventsWidgetComponent,
);
