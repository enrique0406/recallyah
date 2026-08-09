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

  // Inlineados a propósito (ver nota en RecallyahStatusWidget.tsx): const de
  // módulo/import fuera del DSL de @expo/ui dentro de "widget" tira
  // ReferenceError en la extensión. PAPER_*/paperTheme.ts,
  // STREAK_WIDGET_DEEP_LINK/deepLink.ts, ratio de
  // SPRITE_ASPECT_RATIOS.gko_campeon/spriteAssets.ts.
  const PAPER_BG = "#FBF1DE";
  const PAPER_INK = "#2B2723";
  const PAPER_MUTED = "#A79E90";
  const PAPER_LINE = "#EFE2CB";
  const PAPER_FLAME = "#F5A524";
  const SPRITE_MAX_WIDTH = 66;
  const DOT_SIZE = 12;
  const SPRITE_RATIO = 165 / 176; // gko_campeon

  // Defaults seguros para el placeholder()/getSnapshot() de WidgetKit: ANTES
  // del primer updateTimeline `props` llega vacío ({}) — sin esto,
  // `weekDots.map` truena con props sin valores (ver nota grande en
  // RecallyahStatusWidget.tsx).
  const current = props.current ?? 0;
  const daysUnit = props.daysUnit ?? "";
  const statusLabel = props.statusLabel ?? "";
  const weekDots = props.weekDots ?? [];
  const weekStartLabel = props.weekStartLabel ?? "";
  const weekEndLabel = props.weekEndLabel ?? "";

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground(PAPER_BG, "widget"),
        clipShape("containerRelativeShape"),
        widgetURL("recallyah:///"),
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
                <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 40 }), foregroundStyle(PAPER_INK)]}>
                  {String(current)}
                </Text>
                <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 13 }), foregroundStyle(PAPER_MUTED)]}>
                  {daysUnit}
                </Text>
              </HStack>
            </HStack>
            <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 11 }), foregroundStyle(PAPER_MUTED)]}>
              {statusLabel}
            </Text>
          </VStack>

          {props.spriteUri && (
            <VStack
              modifiers={[
                aspectRatio({ ratio: SPRITE_RATIO, contentMode: "fit" }),
                frame({ width: SPRITE_MAX_WIDTH }),
              ]}
            >
              <Image uiImage={props.spriteUri} modifiers={[resizable()]} />
            </VStack>
          )}
        </HStack>

        <HStack spacing={8} alignment="center" modifiers={[frame({ maxWidth: Infinity })]}>
          <Text modifiers={[font({ size: 10 }), foregroundStyle(PAPER_MUTED)]}>{weekStartLabel}</Text>
          <HStack spacing={6} modifiers={[frame({ maxWidth: Infinity, alignment: "center" })]}>
            {weekDots.map((on, i) => (
              <Circle
                key={i}
                modifiers={[foregroundStyle(on ? PAPER_FLAME : PAPER_LINE), frame({ width: DOT_SIZE, height: DOT_SIZE })]}
              />
            ))}
          </HStack>
          <Text modifiers={[font({ size: 10 }), foregroundStyle(PAPER_MUTED)]}>{weekEndLabel}</Text>
        </HStack>
      </VStack>
    </ZStack>
  );
}

export const RecallyahStreakWidget = createWidget<RecallyahStreakProps>(
  "RecallyahStreak",
  RecallyahStreakWidgetComponent,
);
