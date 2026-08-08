import type React from "react";
import {
  FlexWidget,
  ImageWidget,
  OverlapWidget,
  TextWidget,
  type ColorProp,
} from "react-native-android-widget";
import { spriteAspect } from "../src/widgets/spriteAspect";
import { SPRITE_ASSETS } from "../src/widgets/spriteAssets";
import { HABIT_MAP_SPAN } from "../src/widgets/resolveHabitMapWidget";
import { PAPER_BG, PAPER_FLAME, PAPER_HEAT, PAPER_INK, PAPER_MUTED } from "../src/widgets/paperTheme";
import { brandFonts } from "../src/theme/fonts";

// Metro resuelve este archivo (.android.tsx) en vez de RecallyahHabitMapWidget.tsx
// (SwiftUI) automáticamente en Android — mismo patrón que los demás pares de
// widgets. Todo relativo al tamaño REAL de esta instancia (`width`/`height`,
// en dp) — nada en px fijos: el ancho real de un "4×2" varía bastante por
// launcher/densidad (acá resultó bastante más ancho que los ~250dp de
// referencia de app.json), un valor fijo queda chico o desalineado.
//
// `scale` (no `width` directo) para todo lo que consume espacio VERTICAL
// (fuentes, gaps, alto de grilla, sprite): si el widget real sale
// proporcionalmente más ancho que alto que el marco de referencia del mockup
// (364×170, ver paperTheme.ts), dimensionar todo contra `width` sobrepasa el
// alto real disponible y el contenido se recorta contra el `overflow:
// "hidden"` del contenedor. Con el aspect ratio real igual o más angosto que
// el de referencia, `scale === width` y no cambia nada.
const REF_ASPECT = 364 / 170;
const CORNER_RADIUS_FRAC = 0.235;
const PADDING_FRAC = 0.04;
const COLS = 10;
const ROWS = HABIT_MAP_SPAN / COLS; // 3
const GRID_WIDTH_FRAC = 0.62;
const GAP_FRAC = 0.011;
const SPRITE_WIDTH_FRAC = 0.15;
const TITLE_FONT_FRAC = 0.04;
const COUNT_FONT_FRAC = 0.032;
const FOOTER_FONT_FRAC = 0.028;
const DOT_FRAC = 0.024;
const EMPTY_FONT_FRAC = 0.045;

export interface RecallyahHabitMapWidgetProps {
  empty: boolean;
  emptyLabel: string;
  itemName: string;
  color: string;
  doneCount: number;
  total: number;
  levels: number[]; // longitud HABIT_MAP_SPAN, 0..3
  deepLink: string;
  width: number;
  height: number;
}

export function RecallyahHabitMapWidget({
  empty,
  emptyLabel,
  itemName,
  color,
  doneCount,
  total,
  levels,
  deepLink,
  width,
  height,
}: RecallyahHabitMapWidgetProps): React.JSX.Element {
  const scale = Math.min(width, height * REF_ASPECT);
  const cornerRadius = Math.round(Math.min(width, height) * CORNER_RADIUS_FRAC);
  const padding = Math.round(scale * PADDING_FRAC);
  const gap = Math.max(2, Math.round(scale * GAP_FRAC));
  const gridWidth = Math.round(scale * GRID_WIDTH_FRAC);
  const cellSize = Math.round((gridWidth - (COLS - 1) * gap) / COLS);
  const spriteW = Math.round(scale * SPRITE_WIDTH_FRAC);
  const spriteH = Math.round(spriteW / spriteAspect("axo_lector"));
  const dotSize = Math.max(6, Math.round(scale * DOT_FRAC));

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: deepLink }}
      accessibilityLabel={empty ? emptyLabel : itemName}
      style={{
        width: "match_parent",
        height: "match_parent",
        borderRadius: cornerRadius,
        overflow: "hidden",
        backgroundColor: PAPER_BG as ColorProp,
        padding,
      }}
    >
      {empty ? (
        <TextWidget
          text={emptyLabel}
          maxLines={2}
          truncate="END"
          style={{
            fontSize: Math.round(scale * EMPTY_FONT_FRAC),
            fontFamily: brandFonts.h700,
            color: PAPER_INK as ColorProp,
          }}
        />
      ) : (
        <FlexWidget style={{ width: "match_parent", height: "match_parent", flexDirection: "column" }}>
          <FlexWidget
            style={{ width: "match_parent", flexDirection: "row", alignItems: "center", marginBottom: Math.round(scale * 0.028) }}
          >
            <FlexWidget style={{ width: 0, flex: 1, flexDirection: "row", alignItems: "center" }}>
              <FlexWidget
                style={{
                  width: dotSize,
                  height: dotSize,
                  borderRadius: dotSize / 2,
                  backgroundColor: color as ColorProp,
                  marginRight: Math.round(scale * 0.016),
                }}
              />
              <TextWidget
                text={itemName}
                maxLines={1}
                truncate="END"
                style={{
                  fontSize: Math.round(scale * TITLE_FONT_FRAC),
                  fontFamily: brandFonts.h700,
                  color: PAPER_INK as ColorProp,
                }}
              />
            </FlexWidget>
            <TextWidget
              text={`${doneCount} / ${total}`}
              maxLines={1}
              style={{
                fontSize: Math.round(scale * COUNT_FONT_FRAC),
                fontFamily: brandFonts.h700,
                color: PAPER_MUTED as ColorProp,
              }}
            />
          </FlexWidget>

          <FlexWidget style={{ width: "match_parent", flex: 1, flexDirection: "row", alignItems: "flex-end" }}>
            <FlexWidget style={{ width: 0, flex: 1, flexDirection: "column" }}>
              {Array.from({ length: ROWS }).map((_, row) => (
                <FlexWidget
                  key={row}
                  style={{ flexDirection: "row", marginBottom: row === ROWS - 1 ? 0 : gap }}
                >
                  {Array.from({ length: COLS }).map((_, col) => {
                    const index = row * COLS + col;
                    const isToday = index === HABIT_MAP_SPAN - 1;
                    const level = levels[index] ?? 0;
                    return (
                      <FlexWidget
                        key={col}
                        style={{
                          width: cellSize,
                          height: cellSize,
                          borderRadius: Math.round(cellSize * 0.28),
                          backgroundColor: (isToday ? PAPER_FLAME : PAPER_HEAT[level] ?? PAPER_HEAT[0]) as ColorProp,
                          marginRight: col === COLS - 1 ? 0 : gap,
                        }}
                      />
                    );
                  })}
                </FlexWidget>
              ))}

              <FlexWidget style={{ width: gridWidth, flexDirection: "row", marginTop: Math.round(scale * 0.016) }}>
                <FlexWidget style={{ width: 0, flex: 1 }}>
                  <TextWidget
                    text="hace 30 días"
                    maxLines={1}
                    style={{ fontSize: Math.round(scale * FOOTER_FONT_FRAC), color: PAPER_MUTED as ColorProp }}
                  />
                </FlexWidget>
                <TextWidget
                  text="hoy"
                  maxLines={1}
                  style={{ fontSize: Math.round(scale * FOOTER_FONT_FRAC), color: PAPER_MUTED as ColorProp }}
                />
              </FlexWidget>
            </FlexWidget>

            <OverlapWidget style={{ width: spriteW, height: spriteH }}>
              <ImageWidget
                image={SPRITE_ASSETS.axo_lector}
                imageWidth={spriteW}
                imageHeight={spriteH}
                resizeMode="contain"
              />
            </OverlapWidget>
          </FlexWidget>
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
