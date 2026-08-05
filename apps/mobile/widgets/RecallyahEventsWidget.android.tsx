import type React from "react";
import {
  FlexWidget,
  ImageWidget,
  OverlapWidget,
  TextWidget,
  type ColorProp,
} from "react-native-android-widget";
import { lightTheme } from "../src/theme/theme";
import { EVENTS_WIDGET_DEEP_LINK } from "../src/widgets/deepLink";
import { spriteAspect } from "../src/widgets/spriteAspect";
import { SPRITE_ASSETS } from "../src/widgets/spriteAssets";

// Metro resuelve este archivo (.android.tsx) en vez de RecallyahEventsWidget.tsx
// (SwiftUI) automáticamente en Android — mismo patrón que
// RecallyahStatusWidget.android.tsx. Mismo motivo ahí para el radio de esquina
// hardcodeado (WIDGETS.md sección 8 dice que lo debería imponer el launcher,
// pero el widget de racha ya no sigue esa nota — se mantiene la misma
// inconsistencia acá por consistencia visual entre los dos widgets, no se
// corrige en esta tarea).
const { colors } = lightTheme;
const CORNER_RADIUS_FRAC = 0.235;
const PADDING = 16;
const LIP_HEIGHT = 4;
// El gecko acompaña, no protagoniza como en el 2×2 (que llega al 122% del
// ancho): acá un tercio del ancho del widget alcanza.
const SPRITE_WIDTH_FRAC = 0.3;

const ONACCENT_SOFT: ColorProp = "rgba(255, 255, 255, 0.7)";

export interface RecallyahEventsWidgetProps {
  copy: string;
  timeLabel: string;
  doneCount: number;
  total: number;
  /** Tamaño real de ESTA instancia del widget (dp) — de WidgetInfo. */
  width: number;
  height: number;
}

export function RecallyahEventsWidget({
  copy: copyProp,
  timeLabel,
  doneCount,
  total,
  width,
  height,
}: RecallyahEventsWidgetProps): React.JSX.Element {
  const copy = copyProp || "Sin eventos hoy";
  const cornerRadius = Math.round(Math.min(width, height) * CORNER_RADIUS_FRAC);

  const spriteW = Math.round(width * SPRITE_WIDTH_FRAC);
  const spriteH = Math.round(spriteW / spriteAspect("gko_atento"));

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: EVENTS_WIDGET_DEEP_LINK }}
      accessibilityLabel={copy}
      style={{
        width: "match_parent",
        height: "match_parent",
        borderRadius: cornerRadius,
        overflow: "hidden",
        backgroundGradient: {
          from: colors.accent as ColorProp,
          to: colors.accentHover as ColorProp,
          orientation: "TL_BR",
        },
      }}
    >
      <FlexWidget
        style={{
          width: "match_parent",
          flex: 1,
          flexDirection: "row",
          alignItems: "flex-end",
          paddingHorizontal: PADDING,
          paddingVertical: PADDING,
        }}
      >
        <FlexWidget style={{ flex: 1, flexDirection: "column", justifyContent: "flex-end" }}>
          <TextWidget
            text="PRÓXIMO EVENTO"
            style={{ fontSize: 11, fontWeight: "bold", color: ONACCENT_SOFT }}
          />
          <TextWidget
            text={copy}
            maxLines={1}
            truncate="END"
            style={{ fontSize: 17, fontWeight: "bold", color: colors.onAccent as ColorProp, marginTop: 4 }}
          />
          {timeLabel ? (
            <TextWidget
              text={timeLabel}
              style={{ fontSize: 14, fontWeight: "bold", color: colors.onAccent as ColorProp, marginTop: 4 }}
            />
          ) : null}
          {total > 0 ? (
            <TextWidget
              text={`${doneCount}/${total} hoy`}
              style={{ fontSize: 12, fontWeight: "bold", color: ONACCENT_SOFT, marginTop: 4 }}
            />
          ) : null}
        </FlexWidget>

        <OverlapWidget style={{ width: spriteW, height: spriteH }}>
          <ImageWidget
            image={SPRITE_ASSETS.gko_atento}
            imageWidth={spriteW}
            imageHeight={spriteH}
            resizeMode="contain"
          />
        </OverlapWidget>
      </FlexWidget>

      {/* "Labio" 3D inferior: mismo recurso sticker que Button.tsx / la versión iOS de este widget. */}
      <FlexWidget
        style={{ width: "match_parent", height: LIP_HEIGHT, backgroundColor: colors.accentDeep as ColorProp }}
      />
    </FlexWidget>
  );
}
