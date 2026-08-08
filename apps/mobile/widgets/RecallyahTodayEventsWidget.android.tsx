import type React from "react";
import { FlexWidget, TextWidget, type ColorProp } from "react-native-android-widget";
import { TODAY_EVENTS_WIDGET_DEEP_LINK } from "../src/widgets/deepLink";
import type { TodayEventRow } from "../src/widgets/resolveTodayEventsWidget";
import {
  PAPER_BG,
  PAPER_CARD,
  PAPER_CHIP,
  PAPER_FLAME,
  PAPER_FLAME_INK,
  PAPER_INK,
  PAPER_LINE,
  PAPER_MUTED,
} from "../src/widgets/paperTheme";

// Todo relativo al tamaño REAL de esta instancia (`width`/`height`, en dp) —
// nada en px fijos, mismo criterio que los demás widgets 4×2 nuevos.
const CORNER_RADIUS_FRAC = 0.235;
const PADDING_FRAC = 0.038;
const ROW_HEIGHT_FRAC = 0.1;
const ROW_GAP_FRAC = 0.014;
const CHECK_FRAC = 0.05;
const DATE_FONT_FRAC = 0.036;
const PILL_FONT_FRAC = 0.03;
const NAME_FONT_FRAC = 0.036;
const TIME_FONT_FRAC = 0.028;
const TAG_DOT_FRAC = 0.02;
const EMPTY_FONT_FRAC = 0.045;

export interface RecallyahTodayEventsWidgetProps {
  dateLabel: string;
  emptyCopy: string;
  doneCount: number;
  total: number;
  rows: TodayEventRow[];
  width: number;
  height: number;
}

function EventRow({ row, width }: { row: TodayEventRow; width: number }) {
  const rowHeight = Math.round(width * ROW_HEIGHT_FRAC);
  const checkSize = Math.round(width * CHECK_FRAC);
  const tagDot = Math.max(4, Math.round(width * TAG_DOT_FRAC));

  return (
    <FlexWidget
      style={{
        width: "match_parent",
        height: rowHeight,
        borderRadius: Math.round(rowHeight * 0.4),
        backgroundColor: PAPER_CARD as ColorProp,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: Math.round(width * 0.028),
        marginBottom: Math.round(width * ROW_GAP_FRAC),
      }}
    >
      <FlexWidget
        style={{
          width: checkSize,
          height: checkSize,
          borderRadius: checkSize / 2,
          backgroundColor: (row.done ? PAPER_FLAME : PAPER_LINE) as ColorProp,
          alignItems: "center",
          justifyContent: "center",
          marginRight: Math.round(width * 0.024),
        }}
      >
        {row.done ? (
          <TextWidget text="✓" maxLines={1} style={{ fontSize: Math.round(checkSize * 0.55), fontWeight: "bold", color: PAPER_FLAME_INK as ColorProp }} />
        ) : null}
      </FlexWidget>

      {/* width:0 + flex:1: sin `width:0`, `layout_weight` mide el contenido al
          ancho NATURAL y recién reparte el sobrante — un nombre de evento
          largo podía empujar el puntito de color afuera de la fila. */}
      <FlexWidget style={{ width: 0, flex: 1, flexDirection: "column" }}>
        <TextWidget
          text={row.name}
          maxLines={1}
          truncate="END"
          style={{
            fontSize: Math.round(width * NAME_FONT_FRAC),
            fontWeight: row.done ? "normal" : "bold",
            color: (row.done ? PAPER_MUTED : PAPER_INK) as ColorProp,
          }}
        />
        <TextWidget
          text={row.timeLabel}
          maxLines={1}
          style={{ fontSize: Math.round(width * TIME_FONT_FRAC), color: PAPER_MUTED as ColorProp }}
        />
      </FlexWidget>

      <FlexWidget style={{ width: tagDot, height: tagDot, borderRadius: tagDot / 2, backgroundColor: row.color as ColorProp }} />
    </FlexWidget>
  );
}

export function RecallyahTodayEventsWidget({
  dateLabel,
  emptyCopy,
  doneCount,
  total,
  rows,
  width,
  height,
}: RecallyahTodayEventsWidgetProps): React.JSX.Element {
  const cornerRadius = Math.round(Math.min(width, height) * CORNER_RADIUS_FRAC);
  const padding = Math.round(width * PADDING_FRAC);

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: TODAY_EVENTS_WIDGET_DEEP_LINK }}
      accessibilityLabel={total === 0 ? emptyCopy : `${dateLabel}. ${doneCount} de ${total}`}
      style={{
        width: "match_parent",
        height: "match_parent",
        borderRadius: cornerRadius,
        overflow: "hidden",
        backgroundColor: PAPER_BG as ColorProp,
        padding,
        flexDirection: "column",
        justifyContent: total === 0 ? "center" : "flex-start",
      }}
    >
      {total === 0 ? (
        <TextWidget
          text={emptyCopy}
          maxLines={2}
          truncate="END"
          style={{ fontSize: Math.round(width * EMPTY_FONT_FRAC), fontWeight: "bold", color: PAPER_INK as ColorProp }}
        />
      ) : (
        <>
          <FlexWidget
            style={{ width: "match_parent", flexDirection: "row", alignItems: "center", marginBottom: Math.round(width * 0.022) }}
          >
            <FlexWidget style={{ width: 0, flex: 1 }}>
              <TextWidget
                text={dateLabel}
                maxLines={1}
                truncate="END"
                style={{ fontSize: Math.round(width * DATE_FONT_FRAC), fontWeight: "bold", color: PAPER_INK as ColorProp }}
              />
            </FlexWidget>
            <TextWidget
              text={`${doneCount} de ${total}`}
              maxLines={1}
              style={{
                fontSize: Math.round(width * PILL_FONT_FRAC),
                fontWeight: "bold",
                color: PAPER_FLAME_INK as ColorProp,
                backgroundColor: PAPER_CHIP as ColorProp,
                borderRadius: 999,
                paddingHorizontal: Math.round(width * 0.028),
                paddingVertical: Math.round(width * 0.011),
              }}
            />
          </FlexWidget>

          <FlexWidget style={{ width: "match_parent", flexDirection: "column" }}>
            {rows.map((row) => (
              <EventRow key={row.id} row={row} width={width} />
            ))}
          </FlexWidget>
        </>
      )}
    </FlexWidget>
  );
}
