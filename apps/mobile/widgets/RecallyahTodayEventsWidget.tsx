import { Circle, HStack, Image, Rectangle, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import {
  background,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  padding,
  shapes,
  strikethrough,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

import { TODAY_EVENTS_WIDGET_DEEP_LINK } from "../src/widgets/deepLink";
import type { TodayEventRow } from "../src/widgets/resolveTodayEventsWidget";
import { PAPER_BG, PAPER_CARD, PAPER_CHIP, PAPER_FLAME, PAPER_FLAME_INK, PAPER_INK, PAPER_LINE, PAPER_MUTED } from "../src/widgets/paperTheme";

const CHECK_SIZE = 18;

export type RecallyahTodayEventsProps = {
  dateLabel: string;
  emptyCopy: string;
  doneCount: number;
  total: number;
  rows: TodayEventRow[];
};

function EventRow({ row }: { row: TodayEventRow }) {
  return (
    <ZStack
      alignment="leading"
      modifiers={[clipShape("roundedRectangle", 13), frame({ maxWidth: Infinity, height: 34 })]}
    >
      <Rectangle modifiers={[foregroundStyle(PAPER_CARD), frame({ maxWidth: Infinity, maxHeight: Infinity })]} />
      <HStack spacing={9} modifiers={[frame({ maxWidth: Infinity }), padding({ horizontal: 10 })]}>
        <ZStack alignment="center" modifiers={[frame({ width: CHECK_SIZE, height: CHECK_SIZE })]}>
          <Circle
            modifiers={[foregroundStyle(row.done ? PAPER_FLAME : PAPER_LINE), frame({ width: CHECK_SIZE, height: CHECK_SIZE })]}
          />
          {row.done && <Image systemName="checkmark" color={PAPER_FLAME_INK} size={9} />}
        </ZStack>

        <VStack alignment="leading" spacing={1} modifiers={[frame({ maxWidth: Infinity, alignment: "leading" })]}>
          <Text
            modifiers={[
              font({ weight: row.done ? "regular" : "medium", size: 13 }),
              foregroundStyle(row.done ? PAPER_MUTED : PAPER_INK),
              lineLimit(1),
              ...(row.done ? [strikethrough({ isActive: true, pattern: "solid" })] : []),
            ]}
          >
            {row.name}
          </Text>
          <Text modifiers={[font({ size: 10 }), foregroundStyle(PAPER_MUTED)]}>{row.timeLabel}</Text>
        </VStack>

        <Circle modifiers={[foregroundStyle(row.color), frame({ width: 7, height: 7 })]} />
      </HStack>
    </ZStack>
  );
}

function RecallyahTodayEventsWidgetComponent(
  props: RecallyahTodayEventsProps,
  _environment: WidgetEnvironment,
) {
  "widget";

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground(PAPER_BG, "widget"),
        clipShape("containerRelativeShape"),
        widgetURL(TODAY_EVENTS_WIDGET_DEEP_LINK),
      ]}
    >
      <Rectangle modifiers={[foregroundStyle(PAPER_BG), frame({ maxWidth: Infinity, maxHeight: Infinity })]} />

      {props.total === 0 ? (
        <VStack
          alignment="leading"
          modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }), padding({ all: 16 })]}
        >
          <Text modifiers={[font({ weight: "semibold", size: 15 }), foregroundStyle(PAPER_INK)]}>{props.emptyCopy}</Text>
        </VStack>
      ) : (
        <VStack
          alignment="leading"
          spacing={7}
          modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }), padding({ all: 14 })]}
        >
          <HStack modifiers={[frame({ maxWidth: Infinity })]}>
            <Text
              modifiers={[
                frame({ maxWidth: Infinity, alignment: "leading" }),
                font({ weight: "semibold", size: 13 }),
                foregroundStyle(PAPER_INK),
              ]}
            >
              {props.dateLabel}
            </Text>
            <Text
              modifiers={[
                font({ weight: "bold", size: 11 }),
                foregroundStyle(PAPER_FLAME_INK),
                padding({ horizontal: 10, vertical: 4 }),
                background(PAPER_CHIP, shapes.capsule()),
              ]}
            >
              {`${props.doneCount} de ${props.total}`}
            </Text>
          </HStack>

          <VStack spacing={5}>
            {props.rows.map((row) => (
              <EventRow key={row.id} row={row} />
            ))}
          </VStack>
        </VStack>
      )}
    </ZStack>
  );
}

export const RecallyahTodayEventsWidget = createWidget<RecallyahTodayEventsProps>(
  "RecallyahTodayEvents",
  RecallyahTodayEventsWidgetComponent,
);
