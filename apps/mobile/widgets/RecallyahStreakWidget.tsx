import { Circle, HStack, Image, Rectangle, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import {
  aspectRatio,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  padding,
  resizable,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

import { SPRITE_ASPECT_RATIOS } from "../src/widgets/spriteAssets";
import { STREAK_WIDGET_DEEP_LINK } from "../src/widgets/deepLink";
import { PAPER_BG, PAPER_FLAME, PAPER_INK, PAPER_LINE, PAPER_MUTED } from "../src/widgets/paperTheme";

const SPRITE_MAX_WIDTH = 66;
const DOT_SIZE = 12;

export type RecallyahStreakProps = {
  current: number;
  daysUnit: string;
  statusLabel: string;
  weekDots: boolean[]; // longitud 7, lunes..domingo
  weekStartLabel: string;
  weekEndLabel: string;
  spriteUri?: string;
};

function RecallyahStreakWidgetComponent(props: RecallyahStreakProps, _environment: WidgetEnvironment) {
  "widget";

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground(PAPER_BG, "widget"),
        clipShape("containerRelativeShape"),
        widgetURL(STREAK_WIDGET_DEEP_LINK),
      ]}
    >
      <Rectangle modifiers={[foregroundStyle(PAPER_BG), frame({ maxWidth: Infinity, maxHeight: Infinity })]} />

      <VStack
        alignment="leading"
        spacing={14}
        modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }), padding({ all: 16 })]}
      >
        <HStack alignment="bottom" modifiers={[frame({ maxWidth: Infinity })]}>
          <VStack alignment="leading" spacing={6} modifiers={[frame({ maxWidth: Infinity, alignment: "leading" })]}>
            <HStack spacing={12} alignment="center">
              <Image systemName="flame.fill" color={PAPER_FLAME} size={38} />
              <HStack spacing={6} alignment="bottom">
                <Text modifiers={[font({ weight: "heavy", size: 40 }), foregroundStyle(PAPER_INK)]}>
                  {String(props.current)}
                </Text>
                <Text modifiers={[font({ weight: "semibold", size: 13 }), foregroundStyle(PAPER_MUTED)]}>
                  {props.daysUnit}
                </Text>
              </HStack>
            </HStack>
            <Text modifiers={[font({ weight: "medium", size: 11 }), foregroundStyle(PAPER_MUTED)]}>
              {props.statusLabel}
            </Text>
          </VStack>

          {props.spriteUri && (
            <VStack
              modifiers={[
                frame({ width: SPRITE_MAX_WIDTH }),
                aspectRatio({ ratio: SPRITE_ASPECT_RATIOS.gko_campeon, contentMode: "fit" }),
              ]}
            >
              <Image uiImage={props.spriteUri} modifiers={[resizable()]} />
            </VStack>
          )}
        </HStack>

        <HStack spacing={8} alignment="center" modifiers={[frame({ maxWidth: Infinity })]}>
          <Text modifiers={[font({ size: 10 }), foregroundStyle(PAPER_MUTED)]}>{props.weekStartLabel}</Text>
          <HStack spacing={6} modifiers={[frame({ maxWidth: Infinity, alignment: "center" })]}>
            {props.weekDots.map((on, i) => (
              <Circle
                key={i}
                modifiers={[foregroundStyle(on ? PAPER_FLAME : PAPER_LINE), frame({ width: DOT_SIZE, height: DOT_SIZE })]}
              />
            ))}
          </HStack>
          <Text modifiers={[font({ size: 10 }), foregroundStyle(PAPER_MUTED)]}>{props.weekEndLabel}</Text>
        </HStack>
      </VStack>
    </ZStack>
  );
}

export const RecallyahStreakWidget = createWidget<RecallyahStreakProps>(
  "RecallyahStreak",
  RecallyahStreakWidgetComponent,
);
