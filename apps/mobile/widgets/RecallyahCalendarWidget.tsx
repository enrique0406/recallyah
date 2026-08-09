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

import type { CalendarCell } from "../src/widgets/resolveCalendarWidget";

export type RecallyahCalendarProps = {
  monthLabel: string;
  weekdayInitials: string[]; // 7, lunes..domingo
  cells: CalendarCell[]; // 35 o 42
  eventsToday: number;
  eventsTodayLabel: string;
  spriteUri?: string;
};

function RecallyahCalendarWidgetComponent(props: RecallyahCalendarProps, _environment: WidgetEnvironment) {
  "widget";

  // Inlineados a propósito (nada de const de módulo ni import fuera del DSL
  // de @expo/ui): la función "widget" se extrae como fuente y se reevalúa en
  // la extensión con scope limitado a props/environment — cualquier
  // identificador externo tira ReferenceError ahí (ver nota grande en
  // RecallyahStatusWidget.tsx y PROGRESS.md). PAPER_*/paperTheme.ts,
  // CALENDAR_WIDGET_DEEP_LINK/deepLink.ts, ratio de
  // SPRITE_ASPECT_RATIOS.gko_anotador/spriteAssets.ts. `DayCell` también va
  // anidado acá adentro (no a nivel de módulo) por el mismo motivo.
  const PAPER_BG = "#FBF1DE";
  const PAPER_INK = "#2B2723";
  const PAPER_MUTED = "#A79E90";
  const PAPER_FLAME = "#F5A524";
  const PAPER_FLAME_INK = "#412402";
  const COL_WIDTH = 30; // pt — mismo criterio de tamaños fijos que los demás widgets 4×2
  const SIDE_WIDTH = 82;
  const TODAY_DOT = 20;
  const EVENT_DOT = 4;
  const SPRITE_MAX_WIDTH = 54;
  const SPRITE_RATIO = 180 / 176; // gko_anotador

  // Defaults seguros para el placeholder()/getSnapshot() de WidgetKit: ANTES
  // del primer updateTimeline (galería, recién agregado) `props` llega
  // vacío ({} — ver nota grande en RecallyahStatusWidget.tsx) — sin esto,
  // `cells.length`/`weekdayInitials.map` truena y el widget queda negro.
  const monthLabel = props.monthLabel ?? "";
  const weekdayInitials = props.weekdayInitials ?? [];
  const cells = props.cells ?? [];
  const eventsToday = props.eventsToday ?? 0;
  const eventsTodayLabel = props.eventsTodayLabel ?? "";

  function DayCell({ cell }: { cell: CalendarCell }) {
    if (cell.isToday) {
      return (
        <ZStack alignment="center" modifiers={[frame({ width: TODAY_DOT, height: TODAY_DOT })]}>
          <Circle modifiers={[foregroundStyle(PAPER_FLAME), frame({ width: TODAY_DOT, height: TODAY_DOT })]} />
          <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 11 }), foregroundStyle(PAPER_FLAME_INK)]}>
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

  const rows = Math.ceil(cells.length / 7);

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground(PAPER_BG, "widget"),
        clipShape("containerRelativeShape"),
        widgetURL("recallyah:///calendario"),
      ]}
    >
      <Rectangle modifiers={[foregroundStyle(PAPER_BG), frame({ maxWidth: Infinity, maxHeight: Infinity })]} />

      <HStack
        alignment="top"
        spacing={10}
        modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }), padding({ all: 14 })]}
      >
        <VStack alignment="leading" spacing={6} modifiers={[frame({ maxWidth: Infinity, alignment: "leading" })]}>
          <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 13 }), foregroundStyle(PAPER_INK), lineLimit(1)]}>
            {monthLabel}
          </Text>

          <HStack spacing={0}>
            {weekdayInitials.map((d, i) => (
              <Text
                key={i}
                modifiers={[frame({ width: COL_WIDTH }), font({ family: "BricolageGrotesque-Bold", size: 10 }), foregroundStyle(PAPER_MUTED)]}
              >
                {d}
              </Text>
            ))}
          </HStack>

          <VStack spacing={2}>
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
          <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 24 }), foregroundStyle(PAPER_INK)]}>
            {String(eventsToday)}
          </Text>
          <Text modifiers={[font({ weight: "medium", size: 10 }), foregroundStyle(PAPER_MUTED)]}>
            {eventsTodayLabel}
          </Text>

          {props.spriteUri && (
            <VStack
              modifiers={[
                padding({ top: 6 }),
                aspectRatio({ ratio: SPRITE_RATIO, contentMode: "fit" }),
                frame({ width: SPRITE_MAX_WIDTH }),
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
