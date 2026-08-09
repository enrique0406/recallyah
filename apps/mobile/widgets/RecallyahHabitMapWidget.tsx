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

export type RecallyahHabitMapProps = {
  empty: boolean;
  emptyLabel: string; // ya resuelto en el idioma del usuario (solo aplica si empty)
  itemName: string;
  color: string;
  doneCount: number;
  total: number;
  levels: number[]; // longitud HABIT_MAP_SPAN (30), 0..3
  spriteUri?: string;
  deepLink: string;
};

function RecallyahHabitMapWidgetComponent(props: RecallyahHabitMapProps, _environment: WidgetEnvironment) {
  "widget";

  // Inlineados a propósito (ver nota en RecallyahStatusWidget.tsx): const de
  // módulo/import fuera del DSL de @expo/ui dentro de "widget" tira
  // ReferenceError en la extensión. PAPER_*/paperTheme.ts, ratio de
  // SPRITE_ASPECT_RATIOS.axo_lector/spriteAssets.ts, HABIT_MAP_SPAN=30
  // (resolveHabitMapWidget.ts).
  const PAPER_BG = "#FBF1DE";
  const PAPER_INK = "#2B2723";
  const PAPER_MUTED = "#A79E90";
  const PAPER_FLAME = "#F5A524";
  const PAPER_HEAT: readonly [string, string, string, string] = ["#EDE7DA", "#C9E6C0", "#8ED08A", "#4FB05C"];
  const CELL = 20; // pt — mismo criterio de tamaños fijos que los demás widgets 4×2
  const GAP = 4;
  const COLS = 10;
  const ROWS = 3; // HABIT_MAP_SPAN (30) / COLS
  const GRID_WIDTH = COLS * CELL + (COLS - 1) * GAP;
  const SPRITE_MAX_WIDTH = 66;
  const SPRITE_RATIO = 263 / 176; // axo_lector

  // Defaults seguros para el placeholder()/getSnapshot() de WidgetKit: ANTES
  // del primer updateTimeline `props` llega vacío ({}) — `empty` indefinido
  // cae a `true` (la rama que menos datos necesita) y el resto queda con
  // fallback neutro, en vez de tronar en `levels[index]`/etc con props sin
  // valores (ver nota grande en RecallyahStatusWidget.tsx).
  const empty = props.empty ?? true;
  const emptyLabel = props.emptyLabel ?? "";
  const itemName = props.itemName ?? "";
  const color = props.color ?? "#F5A524";
  const doneCount = props.doneCount ?? 0;
  const total = props.total ?? 0;
  const levels = props.levels ?? [];
  const deepLink = props.deepLink ?? "recallyah:///";

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground(PAPER_BG, "widget"),
        clipShape("containerRelativeShape"),
        widgetURL(deepLink),
      ]}
    >
      <Rectangle modifiers={[foregroundStyle(PAPER_BG), frame({ maxWidth: Infinity, maxHeight: Infinity })]} />

      {empty ? (
        <VStack
          alignment="leading"
          modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }), padding({ all: 16 })]}
        >
          <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 15 }), foregroundStyle(PAPER_INK)]}>
            {emptyLabel}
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
              <Circle modifiers={[foregroundStyle(color), frame({ width: 9, height: 9 })]} />
              <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 15 }), foregroundStyle(PAPER_INK), lineLimit(1)]}>
                {itemName}
              </Text>
            </HStack>
            <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 11 }), foregroundStyle(PAPER_MUTED)]}>
              {`${doneCount} / ${total}`}
            </Text>
          </HStack>

          <HStack alignment="bottom" spacing={0} modifiers={[frame({ maxWidth: Infinity })]}>
            <VStack alignment="leading" spacing={8} modifiers={[frame({ maxWidth: Infinity, alignment: "leading" })]}>
              <VStack spacing={GAP}>
                {Array.from({ length: ROWS }).map((_, row) => (
                  <HStack key={row} spacing={GAP}>
                    {Array.from({ length: COLS }).map((_, col) => {
                      const index = row * COLS + col;
                      const isToday = index === COLS * ROWS - 1;
                      const level = levels[index] ?? 0;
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
                  aspectRatio({ ratio: SPRITE_RATIO, contentMode: "fit" }),
                  frame({ width: SPRITE_MAX_WIDTH }),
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
