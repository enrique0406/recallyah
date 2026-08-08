import { Circle, HStack, Image, Text, VStack, ZStack, Rectangle } from "@expo/ui/swift-ui";
import {
  aspectRatio,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  opacity,
  padding,
  resizable,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

import { SPRITE_ASPECT_RATIOS } from "../src/widgets/spriteAssets";
import { CALENDAR_WIDGET_DEEP_LINK } from "../src/widgets/deepLink";
import type { CalendarCell } from "../src/widgets/resolveCalendarWidget";
import { PAPER_BG, PAPER_FLAME, PAPER_FLAME_INK, PAPER_INK, PAPER_MUTED } from "../src/widgets/paperTheme";

const COL_WIDTH = 30; // pt — mismo criterio de tamaños fijos que los demás widgets 4×2
const SIDE_WIDTH = 82;
const TODAY_DOT = 20;
const EVENT_DOT = 4;
const SPRITE_MAX_WIDTH = 54;

export type RecallyahCalendarProps = {
  monthLabel: string;
  weekdayInitials: string[]; // 7, lunes..domingo
  cells: CalendarCell[]; // 35 o 42
  eventsToday: number;
  eventsTodayLabel: string;
  spriteUri?: string;
};

function DayCell({ cell }: { cell: CalendarCell }) {
  if (cell.isToday) {
    return (
      <ZStack alignment="center" modifiers={[frame({ width: TODAY_DOT, height: TODAY_DOT })]}>
        <Circle modifiers={[foregroundStyle(PAPER_FLAME), frame({ width: TODAY_DOT, height: TODAY_DOT })]} />
        <Text modifiers={[font({ weight: "bold", size: 11 }), foregroundStyle(PAPER_FLAME_INK)]}>
          {String(cell.n)}
        </Text>
      </ZStack>
    );
  }
  return (
    <VStack spacing={2} modifiers={[frame({ height: TODAY_DOT }), opacity(cell.out ? 0.4 : 1)]}>
      <Text modifiers={[font({ size: 11 }), foregroundStyle(PAPER_INK)]}>{String(cell.n)}</Text>
      {cell.hasEvent && (
        <Circle modifiers={[foregroundStyle(PAPER_FLAME), frame({ width: EVENT_DOT, height: EVENT_DOT })]} />
      )}
    </VStack>
  );
}

function RecallyahCalendarWidgetComponent(props: RecallyahCalendarProps, _environment: WidgetEnvironment) {
  "widget";

  const rows = Math.ceil(props.cells.length / 7);

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground(PAPER_BG, "widget"),
        clipShape("containerRelativeShape"),
        widgetURL(CALENDAR_WIDGET_DEEP_LINK),
      ]}
    >
      <Rectangle modifiers={[foregroundStyle(PAPER_BG), frame({ maxWidth: Infinity, maxHeight: Infinity })]} />

      <HStack
        alignment="top"
        spacing={10}
        modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }), padding({ all: 14 })]}
      >
        <VStack alignment="leading" spacing={6} modifiers={[frame({ maxWidth: Infinity, alignment: "leading" })]}>
          <Text modifiers={[font({ weight: "semibold", size: 13 }), foregroundStyle(PAPER_INK), lineLimit(1)]}>
            {props.monthLabel}
          </Text>

          <HStack spacing={0}>
            {props.weekdayInitials.map((d, i) => (
              <Text
                key={i}
                modifiers={[frame({ width: COL_WIDTH }), font({ weight: "medium", size: 10 }), foregroundStyle(PAPER_MUTED)]}
              >
                {d}
              </Text>
            ))}
          </HStack>

          <VStack spacing={2}>
            {Array.from({ length: rows }).map((_, r) => (
              <HStack key={r} spacing={0}>
                {props.cells.slice(r * 7, r * 7 + 7).map((cell, c) => (
                  <VStack key={c} modifiers={[frame({ width: COL_WIDTH })]}>
                    <DayCell cell={cell} />
                  </VStack>
                ))}
              </HStack>
            ))}
          </VStack>
        </VStack>

        <VStack alignment="leading" spacing={2} modifiers={[frame({ width: SIDE_WIDTH, alignment: "leading" })]}>
          <Text modifiers={[font({ weight: "heavy", size: 24 }), foregroundStyle(PAPER_INK)]}>
            {String(props.eventsToday)}
          </Text>
          <Text modifiers={[font({ weight: "medium", size: 10 }), foregroundStyle(PAPER_MUTED)]}>
            {props.eventsTodayLabel}
          </Text>

          {props.spriteUri && (
            <VStack
              modifiers={[
                padding({ top: 6 }),
                frame({ width: SPRITE_MAX_WIDTH }),
                aspectRatio({ ratio: SPRITE_ASPECT_RATIOS.gko_anotador, contentMode: "fit" }),
              ]}
            >
              <Image uiImage={props.spriteUri} modifiers={[resizable()]} />
            </VStack>
          )}
        </VStack>
      </HStack>
    </ZStack>
  );
}

export const RecallyahCalendarWidget = createWidget<RecallyahCalendarProps>(
  "RecallyahCalendar",
  RecallyahCalendarWidgetComponent,
);
