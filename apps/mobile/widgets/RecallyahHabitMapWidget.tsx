import { Circle, HStack, Image, Rectangle, Text, VStack, ZStack } from "@expo/ui/swift-ui";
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

import { SPRITE_ASPECT_RATIOS } from "../src/widgets/spriteAssets";
import { PAPER_BG, PAPER_FLAME, PAPER_HEAT, PAPER_INK, PAPER_MUTED } from "../src/widgets/paperTheme";
import { HABIT_MAP_SPAN } from "../src/widgets/resolveHabitMapWidget";

const CELL = 20; // pt — mismo criterio de tamaños fijos que RecallyahEventsWidget.tsx
// (systemMedium no tiene un pt fijo entre devices como systemSmall, pero está
// lo bastante acotado como para no necesitar cálculo relativo — ver ese
// archivo para el precedente).
const GAP = 4;
const COLS = 10;
const ROWS = HABIT_MAP_SPAN / COLS; // 3
const GRID_WIDTH = COLS * CELL + (COLS - 1) * GAP;
const SPRITE_MAX_WIDTH = 66;

export type RecallyahHabitMapProps = {
  empty: boolean;
  emptyLabel: string; // ya resuelto en el idioma del usuario (solo aplica si empty)
  itemName: string;
  color: string;
  doneCount: number;
  total: number;
  levels: number[]; // longitud HABIT_MAP_SPAN, 0..3
  spriteUri?: string;
  deepLink: string;
};

function RecallyahHabitMapWidgetComponent(props: RecallyahHabitMapProps, _environment: WidgetEnvironment) {
  "widget";

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground(PAPER_BG, "widget"),
        clipShape("containerRelativeShape"),
        widgetURL(props.deepLink),
      ]}
    >
      <Rectangle modifiers={[foregroundStyle(PAPER_BG), frame({ maxWidth: Infinity, maxHeight: Infinity })]} />

      {props.empty ? (
        <VStack
          alignment="leading"
          modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }), padding({ all: 16 })]}
        >
          <Text modifiers={[font({ weight: "semibold", size: 15 }), foregroundStyle(PAPER_INK)]}>
            {props.emptyLabel}
          </Text>
        </VStack>
      ) : (
        <VStack
          alignment="leading"
          spacing={10}
          modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }), padding({ all: 16 })]}
        >
          <HStack modifiers={[frame({ maxWidth: Infinity })]}>
            <HStack spacing={7} modifiers={[frame({ maxWidth: Infinity, alignment: "leading" })]}>
              <Circle modifiers={[foregroundStyle(props.color), frame({ width: 9, height: 9 })]} />
              <Text modifiers={[font({ weight: "semibold", size: 15 }), foregroundStyle(PAPER_INK), lineLimit(1)]}>
                {props.itemName}
              </Text>
            </HStack>
            <Text modifiers={[font({ weight: "medium", size: 11 }), foregroundStyle(PAPER_MUTED)]}>
              {`${props.doneCount} / ${props.total}`}
            </Text>
          </HStack>

          <HStack alignment="bottom" spacing={0} modifiers={[frame({ maxWidth: Infinity })]}>
            <VStack alignment="leading" spacing={8} modifiers={[frame({ maxWidth: Infinity, alignment: "leading" })]}>
              <VStack spacing={GAP}>
                {Array.from({ length: ROWS }).map((_, row) => (
                  <HStack key={row} spacing={GAP}>
                    {Array.from({ length: COLS }).map((_, col) => {
                      const index = row * COLS + col;
                      const isToday = index === HABIT_MAP_SPAN - 1;
                      const level = props.levels[index] ?? 0;
                      return (
                        <Rectangle
                          key={col}
                          modifiers={[
                            foregroundStyle(isToday ? PAPER_FLAME : PAPER_HEAT[level] ?? PAPER_HEAT[0]),
                            frame({ width: CELL, height: CELL }),
                            clipShape("roundedRectangle", 6),
                          ]}
                        />
                      );
                    })}
                  </HStack>
                ))}
              </VStack>

              <HStack modifiers={[frame({ width: GRID_WIDTH })]}>
                <Text
                  modifiers={[
                    frame({ maxWidth: Infinity, alignment: "leading" }),
                    font({ size: 10 }),
                    foregroundStyle(PAPER_MUTED),
                  ]}
                >
                  hace 30 días
                </Text>
                <Text modifiers={[font({ size: 10 }), foregroundStyle(PAPER_MUTED)]}>hoy</Text>
              </HStack>
            </VStack>

            {props.spriteUri && (
              <VStack
                modifiers={[
                  frame({ width: SPRITE_MAX_WIDTH }),
                  aspectRatio({ ratio: SPRITE_ASPECT_RATIOS.axo_lector, contentMode: "fit" }),
                ]}
              >
                <Image uiImage={props.spriteUri} modifiers={[resizable()]} />
              </VStack>
            )}
          </HStack>
        </VStack>
      )}
    </ZStack>
  );
}

export const RecallyahHabitMapWidget = createWidget<RecallyahHabitMapProps>(
  "RecallyahHabitMap",
  RecallyahHabitMapWidgetComponent,
);
