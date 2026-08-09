import { Circle, HStack, Image, Rectangle, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import {
  aspectRatio,
  border,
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

// Props ya resueltas por WidgetSync.tsx: la paleta REAL de la app (ver
// resolveWidgetPalette.ts), NO paperTheme — mismo criterio y colores que la
// fila de racha de PetZone (habits/PetZone.tsx: Flame color=t.colors.streak,
// texto de estado color=t.colors.streakText). Nada de esto se resuelve acá
// adentro (ver nota grande en RecallyahStatusWidget.tsx sobre por qué un
// import externo referenciado dentro de "widget" tira ReferenceError).
export type RecallyahStreakProps = {
  current: number;
  daysUnit: string;
  statusLabel: string;
  weekDots: boolean[]; // longitud 7, lunes..domingo
  weekStartLabel: string;
  weekEndLabel: string;
  spriteUri?: string;
  deepLink: string;
  surface: string;
  border: string;
  cardLip: string;
  text: string;
  textFaint: string;
  streak: string;
  streakText: string;
};

function RecallyahStreakWidgetComponent(props: RecallyahStreakProps, _environment: WidgetEnvironment) {
  "widget";

  // Inlineados a propósito (nada de const de módulo ni import fuera del DSL
  // de @expo/ui dentro de "widget"): ratio de SPRITE_ASPECT_RATIOS.gko_campeon
  // (spriteAssets.ts).
  const SPRITE_MAX_WIDTH = 66;
  const DOT_SIZE = 12;
  const SPRITE_RATIO = 165 / 176; // gko_campeon

  // Defaults seguros para el placeholder()/getSnapshot() de WidgetKit: ANTES
  // del primer updateTimeline `props` llega vacío ({}) — sin esto,
  // `weekDots.map` truena con props sin valores (ver nota grande en
  // RecallyahStatusWidget.tsx). Los colores de fallback son el theme claro
  // REAL de la app (theme.ts lightColors), no un color inventado.
  const current = props.current ?? 0;
  const daysUnit = props.daysUnit ?? "";
  const statusLabel = props.statusLabel ?? "";
  const weekDots = props.weekDots ?? [];
  const weekStartLabel = props.weekStartLabel ?? "";
  const weekEndLabel = props.weekEndLabel ?? "";
  const deepLink = props.deepLink ?? "recallyah:///";
  const surface = props.surface ?? "#fffbf3";
  const borderColor = props.border ?? "rgba(42, 18, 32, 0.10)";
  const cardLip = props.cardLip ?? "rgba(42, 18, 32, 0.15)";
  const text = props.text ?? "#2a1220";
  const textFaint = props.textFaint ?? "#a08d97";
  const streak = props.streak ?? "#f59e42";
  const streakText = props.streakText ?? "#b4670f";

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground(surface, "widget"),
        border({ color: borderColor, width: 1 }),
        clipShape("containerRelativeShape"),
        widgetURL(deepLink),
      ]}
    >
      <Rectangle modifiers={[foregroundStyle(surface), frame({ maxWidth: Infinity, maxHeight: Infinity })]} />

      {/* "Labio" inferior (PetZone: borderBottomWidth:3, borderBottomColor:
          cardLip) — siempre visible. */}
      <ZStack alignment="bottom" modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
        <Rectangle modifiers={[foregroundStyle(cardLip), frame({ maxWidth: Infinity, minHeight: 3, maxHeight: 3 })]} />
      </ZStack>

      <VStack
        alignment="leading"
        spacing={14}
        modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }), padding({ all: 16 })]}
      >
        <HStack alignment="bottom" modifiers={[frame({ maxWidth: Infinity })]}>
          <VStack alignment="leading" spacing={6} modifiers={[frame({ maxWidth: Infinity, alignment: "leading" })]}>
            <HStack spacing={12} alignment="center">
              <Image systemName="flame.fill" color={streak} size={38} />
              <HStack spacing={6} alignment="bottom">
                <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 40 }), foregroundStyle(text)]}>
                  {String(current)}
                </Text>
                <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 13 }), foregroundStyle(textFaint)]}>
                  {daysUnit}
                </Text>
              </HStack>
            </HStack>
            <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 11 }), foregroundStyle(streakText)]}>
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
          <Text modifiers={[font({ size: 10 }), foregroundStyle(textFaint)]}>{weekStartLabel}</Text>
          <HStack spacing={6} modifiers={[frame({ maxWidth: Infinity, alignment: "center" })]}>
            {weekDots.map((on, i) => (
              <Circle
                key={i}
                modifiers={[foregroundStyle(on ? streak : borderColor), frame({ width: DOT_SIZE, height: DOT_SIZE })]}
              />
            ))}
          </HStack>
          <Text modifiers={[font({ size: 10 }), foregroundStyle(textFaint)]}>{weekEndLabel}</Text>
        </HStack>
      </VStack>
    </ZStack>
  );
}

export const RecallyahStreakWidget = createWidget<RecallyahStreakProps>(
  "RecallyahStreak",
  RecallyahStreakWidgetComponent,
);
