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

import type { TodayEventRow } from "../src/widgets/resolveTodayEventsWidget";

export type RecallyahTodayEventsProps = {
  dateLabel: string;
  emptyCopy: string;
  doneCount: number;
  total: number;
  rows: TodayEventRow[];
};

function RecallyahTodayEventsWidgetComponent(
  props: RecallyahTodayEventsProps,
  _environment: WidgetEnvironment,
) {
  "widget";

  // Inlineados a propósito (ver nota en RecallyahStatusWidget.tsx): const de
  // módulo/import fuera del DSL de @expo/ui dentro de "widget" tira
  // ReferenceError en la extensión. PAPER_*/paperTheme.ts,
  // TODAY_EVENTS_WIDGET_DEEP_LINK/deepLink.ts. `EventRow` también va anidado
  // acá adentro (no a nivel de módulo) por el mismo motivo.
  const PAPER_BG = "#FBF1DE";
  const PAPER_CARD = "#FFFFFF";
  const PAPER_INK = "#2B2723";
  const PAPER_MUTED = "#A79E90";
  const PAPER_LINE = "#EFE2CB";
  const PAPER_FLAME = "#F5A524";
  const PAPER_FLAME_INK = "#412402";
  const PAPER_CHIP = "#FAC775";
  const CHECK_SIZE = 18;

  // Defaults seguros para el placeholder()/getSnapshot() de WidgetKit: ANTES
  // del primer updateTimeline `props` llega vacío ({}) — `total` indefinido
  // no es `=== 0`, así que sin este default caía en la rama con contenido y
  // `rows.map` tronaba (ver nota grande en RecallyahStatusWidget.tsx).
  const dateLabel = props.dateLabel ?? "";
  const emptyCopy = props.emptyCopy ?? "";
  const doneCount = props.doneCount ?? 0;
  const total = props.total ?? 0;
  const rows = props.rows ?? [];

  function EventRow({ row }: { row: TodayEventRow }) {
    return (
      <ZStack
        alignment="leading"
        modifiers={[
          clipShape("roundedRectangle", 13),
          // minHeight+maxHeight iguales en vez de height exacto: si
          // width/height vienen seteados, FrameModifier usa el overload
          // .frame(width:height:) e ignora maxWidth por completo (ver nota
          // grande en RecallyahStatusWidget.tsx) — con height:34 exacto acá,
          // maxWidth: Infinity nunca se aplicaba y la fila no se estiraba al
          // ancho completo.
          frame({ minHeight: 34, maxHeight: 34, maxWidth: Infinity }),
        ]}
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
                // Bold de marca solo cuando NO está hecho (mismo criterio
                // que el Android de este widget): "hecho" se ve más liviano
                // a propósito, y solo hay empaquetado el peso 700 Bold.
                row.done
                  ? font({ weight: "regular", size: 13 })
                  : font({ family: "BricolageGrotesque-Bold", size: 13 }),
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

      {total === 0 ? (
        <VStack
          alignment="leading"
          modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }), padding({ all: 16 })]}
        >
          <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 15 }), foregroundStyle(PAPER_INK)]}>{emptyCopy}</Text>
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
                font({ family: "BricolageGrotesque-Bold", size: 13 }),
                foregroundStyle(PAPER_INK),
              ]}
            >
              {dateLabel}
            </Text>
            <Text
              modifiers={[
                font({ family: "BricolageGrotesque-Bold", size: 11 }),
                foregroundStyle(PAPER_FLAME_INK),
                padding({ horizontal: 10, vertical: 4 }),
                background(PAPER_CHIP, shapes.capsule()),
              ]}
            >
              {`${doneCount} de ${total}`}
            </Text>
          </HStack>

          <VStack spacing={5}>
            {rows.map((row) => (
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
