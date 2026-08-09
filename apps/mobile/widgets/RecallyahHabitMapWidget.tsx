import { Circle, HStack, Rectangle, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import {
  border,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  opacity,
  padding,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

// Props ya resueltas por WidgetSync.tsx: `tagColor`/`tagInk` (si el hábito
// tiene tag, MISMO criterio y MISMO cálculo que HabitRow — `tinted =
// !!firstHex`, ink = tagInk(hexToRgb(firstHex))) y la paleta REAL de la app
// (ver resolveWidgetPalette.ts), NO paperTheme. Nada de esto se resuelve acá
// adentro (ver nota grande en RecallyahStatusWidget.tsx sobre por qué un
// import externo referenciado dentro de "widget" tira ReferenceError).
export type RecallyahHabitMapProps = {
  empty: boolean;
  emptyLabel?: string; // ya resuelto en el idioma del usuario (solo aplica si empty)
  itemName?: string;
  tagColor?: string;
  tagInk?: string;
  levels?: number[]; // longitud HABIT_MAP_SPAN (30), 0..3
  targets?: boolean[]; // paralelo a levels: si ese día estaba dentro del target del hábito
  deepLink: string;
  surface: string;
  border: string;
  cardLip: string;
  text: string;
  heat0: string;
  heat1: string;
  heat2: string;
  heat3: string;
};

function RecallyahHabitMapWidgetComponent(props: RecallyahHabitMapProps, _environment: WidgetEnvironment) {
  "widget";

  // Layout fijo: 10 columnas × 3 filas = HABIT_MAP_SPAN (30). Sin const de
  // módulo (ver nota de arriba) — literales acá adentro.
  const CELL = 20;
  const GAP = 4;
  const COLS = 10;
  const ROWS = 3;

  // Defaults seguros para el placeholder()/getSnapshot() de WidgetKit (props
  // vacío antes del primer updateTimeline — ver nota grande en
  // RecallyahStatusWidget.tsx). Los colores de fallback son el theme claro
  // REAL de la app (theme.ts lightColors/lightHeat), no un color inventado.
  const empty = props.empty ?? true;
  const emptyLabel = props.emptyLabel ?? "";
  const itemName = props.itemName ?? "";
  const levels = props.levels ?? [];
  const targets = props.targets ?? [];
  const deepLink = props.deepLink ?? "recallyah:///";
  const surface = props.surface ?? "#fffbf3";
  const borderColor = props.border ?? "rgba(42, 18, 32, 0.10)";
  const cardLip = props.cardLip ?? "rgba(42, 18, 32, 0.15)";
  const text = props.text ?? "#2a1220";
  const heat0 = props.heat0 ?? "#edecea";
  const heat1 = props.heat1 ?? "#bfe6c9";
  const heat2 = props.heat2 ?? "#74d495";
  const heat3 = props.heat3 ?? "#22c55e";

  // Mismo criterio que HabitRow: con tag, TODA la tarjeta se tiñe de su color
  // y el texto pasa a su tinta legible; sin tag, se queda en la superficie/
  // texto neutros del tema — nunca un naranja fijo.
  const tinted = !!props.tagColor;
  const cardBg = tinted ? (props.tagColor as string) : surface;
  const nameColor = tinted ? (props.tagInk ?? text) : text;

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground(cardBg, "widget"),
        // Borde 1pt (HabitRow: borderWidth:1, borderColor:border) — SOLO sin
        // tag; con tag, HabitRow pone borderColor:"transparent" (la tarjeta
        // ya se distingue por su propio color). El "labio" inferior (más
        // abajo) NO se pisa por el tinted en ninguno de los dos casos.
        ...(tinted ? [] : [border({ color: borderColor, width: 1 })]),
        clipShape("containerRelativeShape"),
        widgetURL(deepLink),
      ]}
    >
      <Rectangle modifiers={[foregroundStyle(cardBg), frame({ maxWidth: Infinity, maxHeight: Infinity })]} />

      {/* "Labio" inferior (HabitRow: borderBottomWidth:3, borderBottomColor:
          cardLip) — siempre visible, con o sin tag. */}
      <ZStack alignment="bottom" modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
        <Rectangle modifiers={[foregroundStyle(cardLip), frame({ maxWidth: Infinity, minHeight: 3, maxHeight: 3 })]} />
      </ZStack>

      {empty ? (
        <VStack
          alignment="leading"
          modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }), padding({ all: 16 })]}
        >
          <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 15 }), foregroundStyle(text)]}>
            {emptyLabel}
          </Text>
        </VStack>
      ) : (
        <VStack
          alignment="leading"
          spacing={10}
          modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }), padding({ all: 16 })]}
        >
          <HStack spacing={7}>
            {tinted && <Circle modifiers={[foregroundStyle(props.tagColor as string), frame({ width: 9, height: 9 })]} />}
            <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 15 }), foregroundStyle(nameColor), lineLimit(1)]}>
              {itemName}
            </Text>
          </HStack>

          <VStack spacing={GAP}>
            {Array.from({ length: ROWS }).map((_, row) => (
              <HStack key={row} spacing={GAP}>
                {Array.from({ length: COLS }).map((_, col) => {
                  const index = row * COLS + col;
                  const level = levels[index] ?? 0;
                  const isTarget = targets[index] ?? true;
                  const cellColor = level === 3 ? heat3 : level === 2 ? heat2 : level === 1 ? heat1 : heat0;
                  return (
                    <Rectangle
                      key={col}
                      modifiers={[
                        foregroundStyle(cellColor),
                        opacity(isTarget ? 1 : 0.4),
                        frame({ width: CELL, height: CELL }),
                        clipShape("roundedRectangle", 4),
                      ]}
                    />
                  );
                })}
              </HStack>
            ))}
          </VStack>
        </VStack>
      )}
    </ZStack>
  );
}

export const RecallyahHabitMapWidget = createWidget<RecallyahHabitMapProps>(
  "RecallyahHabitMap",
  RecallyahHabitMapWidgetComponent,
);
