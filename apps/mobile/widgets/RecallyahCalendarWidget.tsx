import { Circle, HStack, Text, VStack, ZStack, Rectangle } from "@expo/ui/swift-ui";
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
  strokeBorder,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

import type { CalendarCell } from "../src/widgets/resolveCalendarWidget";

// Props ya resueltas por WidgetSync.tsx: la paleta REAL de la app (ver
// resolveWidgetPalette.ts), NO paperTheme — "hoy" en aro sin relleno (MISMO
// criterio que app/(tabs)/calendario.tsx: dayToday = borderWidth 1.5,
// borderColor accent; NO un círculo relleno), punto de evento en accent
// (styles.dot), sin sprite/personaje (el Calendario real no lo tiene). Nada
// de esto se resuelve acá adentro (ver nota grande en
// RecallyahStatusWidget.tsx sobre por qué un import externo referenciado
// dentro de "widget" tira ReferenceError).
export type RecallyahCalendarProps = {
  monthLabel: string;
  weekdayInitials: string[]; // 7, lunes..domingo
  cells: CalendarCell[]; // 35 o 42
  eventsToday: number;
  eventsTodayLabel: string;
  deepLink: string;
  surface: string;
  border: string;
  cardLip: string;
  text: string;
  textFaint: string;
  accent: string;
};

function RecallyahCalendarWidgetComponent(props: RecallyahCalendarProps, _environment: WidgetEnvironment) {
  "widget";

  // Inlineados a propósito (nada de const de módulo ni import fuera del DSL
  // de @expo/ui dentro de "widget"): tamaños fijos, mismo criterio que los
  // demás widgets 4x2. `DayCell` también va anidado acá adentro (no a nivel
  // de módulo) por el mismo motivo.
  const COL_WIDTH = 29;
  const SIDE_WIDTH = 92;
  const TODAY_DOT = 18;
  const EVENT_DOT = 3;

  // Defaults seguros para el placeholder()/getSnapshot() de WidgetKit: ANTES
  // del primer updateTimeline (galería, recién agregado) `props` llega
  // vacío ({} — ver nota grande en RecallyahStatusWidget.tsx) — sin esto,
  // `cells.length`/`weekdayInitials.map` truena y el widget queda negro. Los
  // colores de fallback son el theme claro REAL de la app (theme.ts
  // lightColors), no un color inventado.
  const monthLabel = props.monthLabel ?? "";
  const weekdayInitials = props.weekdayInitials ?? [];
  const cells = props.cells ?? [];
  const eventsToday = props.eventsToday ?? 0;
  const eventsTodayLabel = props.eventsTodayLabel ?? "";
  const deepLink = props.deepLink ?? "recallyah:///calendario";
  const surface = props.surface ?? "#fffbf3";
  const borderColor = props.border ?? "rgba(42, 18, 32, 0.10)";
  const cardLip = props.cardLip ?? "rgba(42, 18, 32, 0.15)";
  const text = props.text ?? "#2a1220";
  const textFaint = props.textFaint ?? "#a08d97";
  const accent = props.accent ?? "#f5b53f";

  function DayCell({ cell }: { cell: CalendarCell }) {
    if (cell.isToday) {
      return (
        <ZStack alignment="center" modifiers={[frame({ width: TODAY_DOT, height: TODAY_DOT })]}>
          <Circle
            modifiers={[
              strokeBorder({ color: accent, style: { lineWidth: 1.5 }, shape: "circle" }),
              frame({ width: TODAY_DOT, height: TODAY_DOT }),
            ]}
          />
          <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 11 }), foregroundStyle(accent)]}>
            {String(cell.n)}
          </Text>
        </ZStack>
      );
    }
    return (
      <VStack spacing={1} modifiers={[frame({ height: TODAY_DOT }), opacity(cell.out ? 0.5 : 1)]}>
        <Text modifiers={[font({ size: 11 }), foregroundStyle(cell.out ? textFaint : text)]}>{String(cell.n)}</Text>
        {cell.hasEvent && (
          <Circle modifiers={[foregroundStyle(accent), frame({ width: EVENT_DOT, height: EVENT_DOT })]} />
        )}
      </VStack>
    );
  }

  const rows = Math.ceil(cells.length / 7);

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

      {/* "Labio" inferior (HabitRow/PetZone: borderBottomWidth:3,
          borderBottomColor: cardLip) — siempre visible. */}
      <ZStack alignment="bottom" modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
        <Rectangle modifiers={[foregroundStyle(cardLip), frame({ maxWidth: Infinity, minHeight: 3, maxHeight: 3 })]} />
      </ZStack>

      <HStack
        alignment="top"
        spacing={10}
        // Presupuesto vertical (widget mediano con contentMarginsDisabled = 158pt):
        // padding 10+12 = 136 útiles; encabezado de días ~12 + 4 + 6 filas de 18
        // + 5 espacios de 1 = ~134. Un mes puede tener 6 semanas, así que el
        // título del mes va en la columna derecha, no arriba de la grilla.
        modifiers={[
          frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "topLeading" }),
          padding({ top: 10, bottom: 12, leading: 14, trailing: 14 }),
        ]}
      >
        <VStack alignment="leading" spacing={4} modifiers={[frame({ maxWidth: Infinity, alignment: "leading" })]}>
          <HStack spacing={0}>
            {weekdayInitials.map((d, i) => (
              <Text
                key={i}
                modifiers={[frame({ width: COL_WIDTH }), font({ family: "BricolageGrotesque-Bold", size: 10 }), foregroundStyle(textFaint)]}
              >
                {d}
              </Text>
            ))}
          </HStack>

          <VStack spacing={1}>
            {Array.from({ length: rows }).map((_, r) => (
              <HStack key={r} spacing={0}>
                {cells.slice(r * 7, r * 7 + 7).map((cell, c) => (
                  <VStack key={c} modifiers={[frame({ width: COL_WIDTH })]}>
                    <DayCell cell={cell} />
                  </VStack>
                ))}
              </HStack>
            ))}
          </VStack>
        </VStack>

        <VStack alignment="leading" spacing={2} modifiers={[frame({ width: SIDE_WIDTH, alignment: "leading" })]}>
          <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 13 }), foregroundStyle(text), lineLimit(2)]}>
            {monthLabel}
          </Text>
          <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 24 }), foregroundStyle(text)]}>
            {String(eventsToday)}
          </Text>
          <Text modifiers={[font({ weight: "medium", size: 10 }), foregroundStyle(textFaint)]}>
            {eventsTodayLabel}
          </Text>
        </VStack>
      </HStack>
    </ZStack>
  );
}

export const RecallyahCalendarWidget = createWidget<RecallyahCalendarProps>(
  "RecallyahCalendar",
  RecallyahCalendarWidgetComponent,
);
