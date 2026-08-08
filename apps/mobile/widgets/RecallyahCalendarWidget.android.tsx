import type React from "react";
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget, type ColorProp } from "react-native-android-widget";
import { CALENDAR_WIDGET_DEEP_LINK } from "../src/widgets/deepLink";
import { spriteAspect } from "../src/widgets/spriteAspect";
import { SPRITE_ASSETS } from "../src/widgets/spriteAssets";
import type { CalendarCell } from "../src/widgets/resolveCalendarWidget";
import { PAPER_BG, PAPER_FLAME, PAPER_FLAME_INK, PAPER_INK, PAPER_MUTED } from "../src/widgets/paperTheme";

// Todo relativo al tamaño REAL de esta instancia (`width`/`height`, en dp) —
// nada en px fijos, mismo criterio que los demás widgets 4×2 nuevos.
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

function DayCell({ cell, colWidth, dayFont, dotSize }: { cell: CalendarCell; colWidth: number; dayFont: number; dotSize: number }) {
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
            style={{ fontSize: dayFont, fontWeight: "bold", color: PAPER_FLAME_INK as ColorProp }}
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
  const cornerRadius = Math.round(Math.min(width, height) * CORNER_RADIUS_FRAC);
  const padding = Math.round(width * PADDING_FRAC);
  const gutter = Math.round(width * GUTTER_FRAC);
  const sideWidth = Math.round(width * SIDE_WIDTH_FRAC);
  const calWidth = width - sideWidth - 2 * padding - gutter;
  const colWidth = Math.floor(calWidth / 7);
  const spriteW = Math.round(width * SPRITE_WIDTH_FRAC);
  const spriteH = Math.round(spriteW / spriteAspect("gko_anotador"));
  const rows = Math.ceil(cells.length / 7);
  const dowFont = Math.round(width * DOW_FONT_FRAC);
  const dayFont = Math.round(width * DAY_FONT_FRAC);
  const dotSize = Math.max(3, Math.round(width * EVENT_DOT_FRAC));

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
          style={{ fontSize: Math.round(width * MONTH_FONT_FRAC), fontWeight: "bold", color: PAPER_INK as ColorProp, marginBottom: Math.round(width * 0.012) }}
        />

        <FlexWidget style={{ flexDirection: "row" }}>
          {weekdayInitials.map((d, i) => (
            <TextWidget
              key={i}
              text={d}
              maxLines={1}
              style={{ width: colWidth, fontSize: dowFont, fontWeight: "bold", color: PAPER_MUTED as ColorProp }}
            />
          ))}
        </FlexWidget>

        {Array.from({ length: rows }).map((_, r) => (
          <FlexWidget key={r} style={{ flexDirection: "row", marginTop: Math.round(width * 0.006) }}>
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
          style={{ fontSize: Math.round(width * COUNT_FONT_FRAC), fontWeight: "bold", color: PAPER_INK as ColorProp }}
        />
        <TextWidget
          text={eventsTodayLabel}
          maxLines={2}
          truncate="END"
          style={{ width: sideWidth, fontSize: Math.round(width * COUNT_LABEL_FONT_FRAC), color: PAPER_MUTED as ColorProp, marginBottom: Math.round(width * 0.016) }}
        />
        <OverlapWidget style={{ width: spriteW, height: spriteH }}>
          <ImageWidget image={SPRITE_ASSETS.gko_anotador} imageWidth={spriteW} imageHeight={spriteH} resizeMode="contain" />
        </OverlapWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
