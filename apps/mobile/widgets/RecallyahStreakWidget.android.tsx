import type React from "react";
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget, type ColorProp } from "react-native-android-widget";
import { spriteAspect } from "../src/widgets/spriteAspect";
import { SPRITE_ASSETS } from "../src/widgets/spriteAssets";
import { brandFonts } from "../src/theme/fonts";

// Todo relativo al tamaño REAL de esta instancia (`width`/`height`, en dp) —
// nada en px fijos. El tamaño real de un widget "4×2" varía bastante por
// launcher/densidad (acá resultó bastante más ancho que los ~250dp de
// referencia de app.json), así que un valor fijo queda chico o desalineado.
//
// Raíz = OverlapWidget (NO FlexWidget con flex-row): probamos primero el
// personaje como hermano de una fila flex (texto flex:1 + sprite fijo), con
// width:0 en la columna de texto para forzar el achique — igual se seguía
// saliendo del recorte redondeado.
//
// El sprite NO usa margin (a diferencia de un intento previo): un hijo
// directo de OverlapWidget (FrameLayout nativo) pierde su margin al
// agregarse al padre — la lib arma cada view con LinearLayout.LayoutParams y
// FrameLayout.generateLayoutParams() descarta esos márgenes al no ser del
// mismo tipo (ver la investigación completa en
// RecallyahStatusWidget.android.tsx). En su lugar, el sprite va en un
// FlexWidget del tamaño de la tarjeta con alignItems/justifyContent para la
// esquina (eso sí sobrevive: es `view.setGravity()`) y padding para el
// inset — `padding` se aplica directo a la vista del propio contenedor
// (`view.setPadding()`), no es un LayoutParam del hijo, así que tampoco lo
// toca este bug.
//
// `scale` (no `width` directo) para todo lo que consume espacio VERTICAL:
// si el widget real sale proporcionalmente más ancho que alto que el marco
// de referencia (364×170), dimensionar contra `width` sobrepasa el alto real
// disponible. Con el aspect ratio real igual o más angosto que el de
// referencia, `scale === width` y no cambia nada.
const REF_ASPECT = 364 / 170;
const CORNER_RADIUS_FRAC = 0.235;
const PADDING_FRAC = 0.04;
const FLAME_FRAC = 0.1;
const COUNT_FONT_FRAC = 0.11;
const DAYS_UNIT_FONT_FRAC = 0.042;
const STATUS_FONT_FRAC = 0.036;
const WEEK_LABEL_FONT_FRAC = 0.032;
const SPRITE_WIDTH_FRAC = 0.15;
const SPRITE_TOP_FRAC = 0.06;
const DOT_FRAC = 0.028;

export interface RecallyahStreakWidgetProps {
  current: number;
  daysUnit: string;
  statusLabel: string;
  weekDots: readonly boolean[]; // longitud 7, lunes..domingo
  weekStartLabel: string;
  weekEndLabel: string;
  deepLink: string;
  surface: string;
  border: string;
  cardLip: string;
  text: string;
  textFaint: string;
  streak: string;
  streakText: string;
  width: number;
  height: number;
}

export function RecallyahStreakWidget({
  current,
  daysUnit,
  statusLabel,
  weekDots,
  weekStartLabel,
  weekEndLabel,
  deepLink,
  surface,
  border,
  cardLip,
  text,
  textFaint,
  streak,
  streakText,
  width,
  height,
}: RecallyahStreakWidgetProps): React.JSX.Element {
  const scale = Math.min(width, height * REF_ASPECT);
  const cornerRadius = Math.round(Math.min(width, height) * CORNER_RADIUS_FRAC);
  const padding = Math.round(scale * PADDING_FRAC);
  const spriteW = Math.round(scale * SPRITE_WIDTH_FRAC);
  const spriteH = Math.round(spriteW / spriteAspect("gko_campeon"));
  const dotSize = Math.max(6, Math.round(scale * DOT_FRAC));

  return (
    <OverlapWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: deepLink }}
      accessibilityLabel={`${current} ${daysUnit}. ${statusLabel}`}
      style={{
        width: "match_parent",
        height: "match_parent",
        borderRadius: cornerRadius,
        overflow: "hidden",
        backgroundColor: surface as ColorProp,
        borderWidth: 1,
        borderColor: border as ColorProp,
        borderBottomWidth: 3,
        borderBottomColor: cardLip as ColorProp,
      }}
    >
      <FlexWidget style={{ width: "match_parent", height: "match_parent", flexDirection: "column", padding }}>
        <FlexWidget style={{ width: "match_parent", flex: 1, flexDirection: "column", justifyContent: "flex-end" }}>
          <FlexWidget style={{ flexDirection: "row", alignItems: "center" }}>
            <TextWidget text="🔥" style={{ fontSize: Math.round(scale * FLAME_FRAC) }} />
            <TextWidget
              text={String(current)}
              maxLines={1}
              style={{
                fontSize: Math.round(scale * COUNT_FONT_FRAC),
                fontFamily: brandFonts.h700,
                color: text as ColorProp,
                marginLeft: Math.round(scale * 0.02),
              }}
            />
            <TextWidget
              text={` ${daysUnit}`}
              maxLines={1}
              style={{
                fontSize: Math.round(scale * DAYS_UNIT_FONT_FRAC),
                fontFamily: brandFonts.h700,
                color: textFaint as ColorProp,
                marginLeft: Math.round(scale * 0.012),
              }}
            />
          </FlexWidget>
          <TextWidget
            text={statusLabel}
            maxLines={1}
            truncate="END"
            style={{
              fontSize: Math.round(scale * STATUS_FONT_FRAC),
              fontFamily: brandFonts.h700,
              color: streakText as ColorProp,
              marginTop: Math.round(scale * 0.012),
            }}
          />
        </FlexWidget>

        <FlexWidget style={{ width: "match_parent", flexDirection: "row", alignItems: "center", marginTop: Math.round(scale * 0.028) }}>
          <TextWidget
            text={weekStartLabel}
            maxLines={1}
            style={{ fontSize: Math.round(scale * WEEK_LABEL_FONT_FRAC), color: textFaint as ColorProp, marginRight: Math.round(scale * 0.02) }}
          />
          <FlexWidget style={{ width: 0, flex: 1, flexDirection: "row", justifyContent: "space-evenly" }}>
            {weekDots.map((on, i) => (
              <FlexWidget
                key={i}
                style={{
                  width: dotSize,
                  height: dotSize,
                  borderRadius: dotSize / 2,
                  backgroundColor: (on ? streak : border) as ColorProp,
                }}
              />
            ))}
          </FlexWidget>
          <TextWidget
            text={weekEndLabel}
            maxLines={1}
            style={{ fontSize: Math.round(scale * WEEK_LABEL_FONT_FRAC), color: textFaint as ColorProp, marginLeft: Math.round(scale * 0.02) }}
          />
        </FlexWidget>
      </FlexWidget>

      <FlexWidget
        style={{
          width: "match_parent",
          height: "match_parent",
          alignItems: "flex-end",
          justifyContent: "flex-start",
          paddingTop: Math.round(height * SPRITE_TOP_FRAC),
          paddingRight: padding,
        }}
      >
        <ImageWidget image={SPRITE_ASSETS.gko_campeon} imageWidth={spriteW} imageHeight={spriteH} resizeMode="contain" />
      </FlexWidget>
    </OverlapWidget>
  );
}
