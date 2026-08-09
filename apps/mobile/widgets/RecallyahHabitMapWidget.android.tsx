import type React from "react";
import { FlexWidget, TextWidget, type ColorProp } from "react-native-android-widget";
import { HABIT_MAP_SPAN } from "../src/widgets/resolveHabitMapWidget";
import { brandFonts } from "../src/theme/fonts";

// Metro resuelve este archivo (.android.tsx) en vez de RecallyahHabitMapWidget.tsx
// (SwiftUI) automáticamente en Android — mismo patrón que los demás pares de
// widgets. Todo relativo al tamaño REAL de esta instancia (`width`/`height`,
// en dp) — nada en px fijos: el ancho real de un "4×2" varía bastante por
// launcher/densidad, un valor fijo queda chico o desalineado.
//
// `scale` (no `width` directo) para todo lo que consume espacio VERTICAL
// (fuentes, gaps, alto de grilla): si el widget real sale proporcionalmente
// más ancho que alto que el marco de referencia (364×170), dimensionar todo
// contra `width` sobrepasa el alto real disponible y el contenido se recorta
// contra el `overflow: "hidden"` del contenedor. Con el aspect ratio real
// igual o más angosto que el de referencia, `scale === width` y no cambia nada.
const REF_ASPECT = 364 / 170;
const CORNER_RADIUS_FRAC = 0.235;
const PADDING_FRAC = 0.04;
const COLS = 10;
const ROWS = HABIT_MAP_SPAN / COLS; // 3
const GAP_FRAC = 0.011;
const TITLE_FONT_FRAC = 0.04;
const DOT_FRAC = 0.024;
const EMPTY_FONT_FRAC = 0.045;

// react-native-android-widget no soporta `opacity` como estilo (no es un
// RemoteViews estándar) — para atenuar las celdas fuera del target (mismo
// criterio que Heatmap.tsx: `opacity: 0.4`), se mezcla el color de la celda
// hacia el fondo de la tarjeta. Mismo efecto visual, sin depender de opacity.
function mixHex(hex: string, bgHex: string, weight: number): string {
  const clean = (s: string) => s.replace("#", "");
  const h1 = clean(hex);
  const h2 = clean(bgHex);
  const chan = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  const mix = (a: number, b: number) => Math.round(a * weight + b * (1 - weight));
  const c = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0");
  return `#${c(mix(chan(h1, 0), chan(h2, 0)))}${c(mix(chan(h1, 2), chan(h2, 2)))}${c(mix(chan(h1, 4), chan(h2, 4)))}`;
}

export interface RecallyahHabitMapWidgetProps {
  empty: boolean;
  emptyLabel?: string;
  itemName?: string;
  tagColor?: string;
  tagInk?: string;
  levels?: readonly number[]; // longitud HABIT_MAP_SPAN, 0..3
  targets?: readonly boolean[]; // paralelo a levels: si ese día estaba dentro del target del hábito
  deepLink: string;
  surface: string;
  border: string;
  cardLip: string;
  text: string;
  heat0: string;
  heat1: string;
  heat2: string;
  heat3: string;
  width: number;
  height: number;
}

export function RecallyahHabitMapWidget({
  empty,
  emptyLabel = "",
  itemName = "",
  tagColor,
  tagInk,
  levels = [],
  targets = [],
  deepLink,
  surface,
  border,
  cardLip,
  text,
  heat0,
  heat1,
  heat2,
  heat3,
  width,
  height,
}: RecallyahHabitMapWidgetProps): React.JSX.Element {
  const scale = Math.min(width, height * REF_ASPECT);
  const cornerRadius = Math.round(Math.min(width, height) * CORNER_RADIUS_FRAC);
  const padding = Math.round(scale * PADDING_FRAC);
  const gap = Math.max(2, Math.round(scale * GAP_FRAC));
  const dotSize = Math.max(6, Math.round(scale * DOT_FRAC));
  // La grilla ocupa el ancho disponible completo (menos el padding, ya
  // aplicado por el contenedor) — 10 columnas parejas con gap entre ellas.
  const gridWidth = width - 2 * padding;
  const cellSize = Math.round((gridWidth - (COLS - 1) * gap) / COLS);

  // Mismo criterio que HabitRow: con tag, TODA la tarjeta se tiñe de su color
  // y el texto pasa a su tinta legible; sin tag, se queda en la superficie/
  // texto neutros del tema — nunca un naranja fijo. El borde de 1dp
  // (borderColor) se vuelve transparente con tag (igual que HabitRow); el
  // "labio" inferior de 3dp (cardLip) queda SIEMPRE, con o sin tag.
  const tinted = !!tagColor;
  const cardBg = tinted ? tagColor : surface;
  const nameColor = tinted ? (tagInk ?? text) : text;
  const heat = [heat0, heat1, heat2, heat3];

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
        backgroundColor: cardBg as ColorProp,
        borderWidth: 1,
        borderColor: (tinted ? "transparent" : border) as ColorProp,
        borderBottomWidth: 3,
        borderBottomColor: cardLip as ColorProp,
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
            color: text as ColorProp,
          }}
        />
      ) : (
        <FlexWidget style={{ width: "match_parent", height: "match_parent", flexDirection: "column" }}>
          <FlexWidget
            style={{ flexDirection: "row", alignItems: "center", marginBottom: Math.round(scale * 0.028) }}
          >
            {tinted ? (
              <FlexWidget
                style={{
                  width: dotSize,
                  height: dotSize,
                  borderRadius: dotSize / 2,
                  backgroundColor: tagColor as ColorProp,
                  marginRight: Math.round(scale * 0.016),
                }}
              />
            ) : null}
            <TextWidget
              text={itemName}
              maxLines={1}
              truncate="END"
              style={{
                fontSize: Math.round(scale * TITLE_FONT_FRAC),
                fontFamily: brandFonts.h700,
                color: nameColor as ColorProp,
              }}
            />
          </FlexWidget>

          <FlexWidget style={{ width: "match_parent", flex: 1, flexDirection: "column", justifyContent: "flex-end" }}>
            {Array.from({ length: ROWS }).map((_, row) => (
              <FlexWidget
                key={row}
                style={{ flexDirection: "row", marginBottom: row === ROWS - 1 ? 0 : gap }}
              >
                {Array.from({ length: COLS }).map((_, col) => {
                  const index = row * COLS + col;
                  const level = levels[index] ?? 0;
                  const isTarget = targets[index] ?? true;
                  const raw = heat[level] ?? heat0;
                  const cellColor = isTarget ? raw : mixHex(raw, cardBg, 0.4);
                  return (
                    <FlexWidget
                      key={col}
                      style={{
                        width: cellSize,
                        height: cellSize,
                        borderRadius: Math.round(cellSize * 0.2),
                        backgroundColor: cellColor as ColorProp,
                        marginRight: col === COLS - 1 ? 0 : gap,
                      }}
                    />
                  );
                })}
              </FlexWidget>
            ))}
          </FlexWidget>
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
