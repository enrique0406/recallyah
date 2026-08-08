import type React from "react";
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget, type ColorProp } from "react-native-android-widget";
import { CALENDAR_WIDGET_DEEP_LINK } from "../src/widgets/deepLink";
import { spriteAspect } from "../src/widgets/spriteAspect";
import { SPRITE_ASSETS } from "../src/widgets/spriteAssets";
import type { CalendarCell } from "../src/widgets/resolveCalendarWidget";
import { PAPER_BG, PAPER_FLAME, PAPER_FLAME_INK, PAPER_INK, PAPER_MUTED } from "../src/widgets/paperTheme";
import { brandFonts } from "../src/theme/fonts";

// Todo relativo al tamaño REAL de esta instancia (`width`/`height`, en dp) —
// nada en px fijos, mismo criterio que los demás widgets 4×2 nuevos.
//
// `scale` (no `width` directo) para lo que consume espacio VERTICAL (fuentes,
// padding, gutter, sprite): si el widget real sale proporcionalmente más
// ancho que alto que el marco de referencia del mockup (364×170, ver
// paperTheme.ts), dimensionar contra `width` sobrepasa el alto real
// disponible. `sideWidth`/`calWidth`/`colWidth` SÍ quedan en `width` real:
// tienen que partir el ancho REAL disponible para que la grilla de 7
// columnas y la columna lateral encajen exactas, no son "contenido" que
// pueda dejar aire de sobra.
const REF_ASPECT = 364 / 170;
const CORNER_RADIUS_FRAC = 0.235;
const PADDING_FRAC = 0.04;
const GUTTER_FRAC = 0.028;
const SIDE_WIDTH_FRAC = 0.2;
const SPRITE_WIDTH_FRAC = 0.13;
const MONTH_FONT_FRAC = 0.036;
const DOW_FONT_FRAC = 0.028;
const DAY_FONT_FRAC = 0.03;
const EVENT_DOT_FRAC = 0.011;
const COUNT_FONT_FRAC = 0.068;
const COUNT_LABEL_FONT_FRAC = 0.028;

export interface RecallyahCalendarWidgetProps {
  monthLabel: string;
  weekdayInitials: string[];
  cells: CalendarCell[];
  eventsToday: number;
  eventsTodayLabel: string;
  width: number;
  height: number;
}

function DayCell({
  cell,
  colWidth,
  dayFont,
  dotSize,
}: {
  cell: CalendarCell;
  colWidth: number;
  dayFont: number;
  dotSize: number;
}) {
  if (cell.isToday) {
    const dot = Math.round(colWidth * 0.72);
    return (
      <OverlapWidget style={{ width: colWidth, height: dot }}>
        <FlexWidget
          style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: PAPER_FLAME as ColorProp }}
        />
        <FlexWidget style={{ width: dot, height: dot, alignItems: "center", justifyContent: "center" }}>
          <TextWidget
            text={String(cell.n)}
            maxLines={1}
            style={{ fontSize: dayFont, fontFamily: brandFonts.h700, color: PAPER_FLAME_INK as ColorProp }}
          />
        </FlexWidget>
      </OverlapWidget>
    );
  }
  return (
    <FlexWidget style={{ width: colWidth, flexDirection: "column", alignItems: "center" }}>
      <TextWidget
        text={String(cell.n)}
        maxLines={1}
        style={{ fontSize: dayFont, color: (cell.out ? PAPER_MUTED : PAPER_INK) as ColorProp }}
      />
      {cell.hasEvent ? (
        <FlexWidget style={{ width: dotSize, height: dotSize, borderRadius: dotSize / 2, backgroundColor: PAPER_FLAME as ColorProp, marginTop: dotSize / 2 }} />
      ) : (
        <FlexWidget style={{ width: dotSize, height: dotSize, marginTop: dotSize / 2 }} />
      )}
    </FlexWidget>
  );
}

export function RecallyahCalendarWidget({
  monthLabel,
  weekdayInitials,
  cells,
  eventsToday,
  eventsTodayLabel,
  width,
  height,
}: RecallyahCalendarWidgetProps): React.JSX.Element {
  const scale = Math.min(width, height * REF_ASPECT);
  const cornerRadius = Math.round(Math.min(width, height) * CORNER_RADIUS_FRAC);
  const padding = Math.round(scale * PADDING_FRAC);
  const gutter = Math.round(scale * GUTTER_FRAC);
  const sideWidth = Math.round(width * SIDE_WIDTH_FRAC);
  const calWidth = width - sideWidth - 2 * padding - gutter;
  const colWidth = Math.floor(calWidth / 7);
  const spriteW = Math.round(scale * SPRITE_WIDTH_FRAC);
  const spriteH = Math.round(spriteW / spriteAspect("gko_anotador"));
  const rows = Math.ceil(cells.length / 7);
  const dowFont = Math.round(scale * DOW_FONT_FRAC);
  const dayFont = Math.round(scale * DAY_FONT_FRAC);
  const dotSize = Math.max(3, Math.round(scale * EVENT_DOT_FRAC));
  // Meses de 6 semanas (42 celdas, ~4-5 veces al año) necesitan una fila más
  // que los de 5 (35) en la MISMA altura disponible — sin esto, la sexta fila
  // se corre fuera del recorte redondeado del widget.
  const rowGap = rows > 5 ? Math.round(scale * 0.003) : Math.round(scale * 0.006);

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: CALENDAR_WIDGET_DEEP_LINK }}
      accessibilityLabel={`${monthLabel}. ${eventsToday} ${eventsTodayLabel}`}
      style={{
        width: "match_parent",
        height: "match_parent",
        borderRadius: cornerRadius,
        overflow: "hidden",
        backgroundColor: PAPER_BG as ColorProp,
        padding,
        flexDirection: "row",
      }}
    >
      {/* width:0 + flex:1: sin `width:0`, `layout_weight` en Android mide el
          contenido al ancho NATURAL y recién reparte el sobrante — la columna
          del calendario podía terminar más ancha que su cupo real y empujar
          la columna lateral (con el personaje) afuera del recorte del widget. */}
      <FlexWidget style={{ width: 0, flex: 1, flexDirection: "column", marginRight: gutter }}>
        <TextWidget
          text={monthLabel}
          maxLines={1}
          truncate="END"
          style={{ fontSize: Math.round(scale * MONTH_FONT_FRAC), fontFamily: brandFonts.h700, color: PAPER_INK as ColorProp, marginBottom: Math.round(scale * 0.012) }}
        />

        <FlexWidget style={{ flexDirection: "row" }}>
          {weekdayInitials.map((d, i) => (
            <TextWidget
              key={i}
              text={d}
              maxLines={1}
              style={{ width: colWidth, fontSize: dowFont, fontFamily: brandFonts.h700, color: PAPER_MUTED as ColorProp }}
            />
          ))}
        </FlexWidget>

        {Array.from({ length: rows }).map((_, r) => (
          <FlexWidget key={r} style={{ flexDirection: "row", marginTop: rowGap }}>
            {cells.slice(r * 7, r * 7 + 7).map((cell, c) => (
              <DayCell key={c} cell={cell} colWidth={colWidth} dayFont={dayFont} dotSize={dotSize} />
            ))}
          </FlexWidget>
        ))}
      </FlexWidget>

      <FlexWidget style={{ width: sideWidth, flexDirection: "column" }}>
        <TextWidget
          text={String(eventsToday)}
          maxLines={1}
          style={{ fontSize: Math.round(scale * COUNT_FONT_FRAC), fontFamily: brandFonts.h700, color: PAPER_INK as ColorProp }}
        />
        <TextWidget
          text={eventsTodayLabel}
          maxLines={2}
          truncate="END"
          style={{ width: sideWidth, fontSize: Math.round(scale * COUNT_LABEL_FONT_FRAC), color: PAPER_MUTED as ColorProp, marginBottom: Math.round(scale * 0.016) }}
        />
        <OverlapWidget style={{ width: spriteW, height: spriteH }}>
          <ImageWidget image={SPRITE_ASSETS.gko_anotador} imageWidth={spriteW} imageHeight={spriteH} resizeMode="contain" />
        </OverlapWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
