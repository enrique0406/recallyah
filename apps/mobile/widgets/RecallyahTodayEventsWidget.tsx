import { Circle, HStack, Image, Rectangle, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import {
  background,
  border,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  opacity,
  padding,
  shapes,
  strikethrough,
  strokeBorder,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

import type { TodayEventRow } from "../src/widgets/resolveTodayEventsWidget";

// Props ya resueltas por WidgetSync.tsx: `tagColor`/`tagInk`/`tagInkSoft` por
// fila (si el item tiene tag, MISMO criterio y cálculo que ItemCard —
// `tinted = !!firstHex`, ink = tagCardInk(hexToRgb(firstHex))) y la paleta
// REAL de la app (ver resolveWidgetPalette.ts), NO paperTheme. Nada de esto
// se resuelve acá adentro (ver nota grande en RecallyahStatusWidget.tsx sobre
// por qué un import externo referenciado dentro de "widget" tira ReferenceError).
export type RecallyahTodayEventsProps = {
  dateLabel: string;
  emptyCopy: string;
  doneCount: number;
  total: number;
  rows: TodayEventRow[];
  deepLink: string;
  surface: string;
  surface2: string;
  border: string;
  cardLip: string;
  text: string;
  textFaint: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  onAccent: string;
};

function RecallyahTodayEventsWidgetComponent(
  props: RecallyahTodayEventsProps,
  _environment: WidgetEnvironment,
) {
  "widget";

  const CHECK_SIZE = 18;

  // Defaults seguros para el placeholder()/getSnapshot() de WidgetKit: ANTES
  // del primer updateTimeline `props` llega vacío ({}) — `total` indefinido
  // no es `=== 0`, así que sin este default caía en la rama con contenido y
  // `rows.map` tronaba (ver nota grande en RecallyahStatusWidget.tsx). Los
  // colores de fallback son el theme claro REAL de la app (theme.ts
  // lightColors), no un color inventado.
  const dateLabel = props.dateLabel ?? "";
  const emptyCopy = props.emptyCopy ?? "";
  const doneCount = props.doneCount ?? 0;
  const total = props.total ?? 0;
  const rows = props.rows ?? [];
  const deepLink = props.deepLink ?? "recallyah:///calendario";
  const surface = props.surface ?? "#fffbf3";
  const surface2 = props.surface2 ?? "#efe3cf";
  const borderColor = props.border ?? "rgba(42, 18, 32, 0.10)";
  const cardLip = props.cardLip ?? "rgba(42, 18, 32, 0.15)";
  const text = props.text ?? "#2a1220";
  const textFaint = props.textFaint ?? "#a08d97";
  const accent = props.accent ?? "#f5b53f";
  const accentSoft = props.accentSoft ?? "rgba(245, 181, 63, 0.16)";
  const accentText = props.accentText ?? "#22334a";
  const onAccent = props.onAccent ?? "#ffffff";

  function EventRow({ row }: { row: TodayEventRow }) {
    const tinted = !!row.tagColor;
    const rowBg = tinted ? (row.tagColor as string) : surface2;
    const ink = tinted ? (row.tagInk ?? text) : text;
    const inkSoft = tinted ? (row.tagInkSoft ?? textFaint) : textFaint;

    return (
      <ZStack
        alignment="leading"
        modifiers={[
          // minHeight+maxHeight iguales en vez de height exacto: si
          // width/height vienen seteados, FrameModifier usa el overload
          // .frame(width:height:) e ignora maxWidth por completo (ver nota
          // grande en RecallyahStatusWidget.tsx).
          frame({ minHeight: 32, maxHeight: 32, maxWidth: Infinity }),
          clipShape("roundedRectangle", 10),
        ]}
      >
        <Rectangle modifiers={[foregroundStyle(rowBg), frame({ maxWidth: Infinity, maxHeight: Infinity })]} />
        <HStack spacing={9} modifiers={[frame({ maxWidth: Infinity }), padding({ horizontal: 10 })]}>
          <ZStack alignment="center" modifiers={[frame({ width: CHECK_SIZE, height: CHECK_SIZE })]}>
            {/* Mismo criterio que CountCheck.tsx: círculo relleno de accent +
                check en onAccent encima — dos hijos hermanos del ZStack (sin
                Fragment: no hay otro widget que lo use todavía, ver el
                patrón ya probado del halo+sprite en RecallyahStatusWidget.tsx). */}
            {row.done && (
              <Circle modifiers={[foregroundStyle(accent), frame({ width: CHECK_SIZE, height: CHECK_SIZE })]} />
            )}
            {row.done && <Image systemName="checkmark" color={onAccent} size={9} />}
            {!row.done && (
              // strokeBorder (no border): border() dibuja el rectángulo del
              // frame, no el contorno de la forma — para un aro circular hace
              // falta el modifier shape-aware (ver ViewModifierRegistry.swift).
              <Circle
                modifiers={[
                  strokeBorder({ color: accentText, style: { lineWidth: 1.6 }, shape: "circle" }),
                  frame({ width: CHECK_SIZE, height: CHECK_SIZE }),
                ]}
              />
            )}
          </ZStack>

          <VStack alignment="leading" spacing={1} modifiers={[frame({ maxWidth: Infinity, alignment: "leading" })]}>
            <Text
              modifiers={[
                font({ family: "BricolageGrotesque-Bold", size: 13 }),
                foregroundStyle(ink),
                opacity(row.done ? 0.55 : 1),
                lineLimit(1),
                ...(row.done ? [strikethrough({ isActive: true, pattern: "solid" })] : []),
              ]}
            >
              {row.name}
            </Text>
            {row.timeLabel ? (
              <Text modifiers={[font({ size: 10 }), foregroundStyle(inkSoft)]}>{row.timeLabel}</Text>
            ) : null}
          </VStack>
        </HStack>
      </ZStack>
    );
  }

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

      {/* "Labio" inferior (ItemCard/HabitRow: borderBottomWidth:3,
          borderBottomColor: cardLip) — siempre visible. */}
      <ZStack alignment="bottom" modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
        <Rectangle modifiers={[foregroundStyle(cardLip), frame({ maxWidth: Infinity, minHeight: 3, maxHeight: 3 })]} />
      </ZStack>

      {total === 0 ? (
        <VStack
          alignment="leading"
          modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }), padding({ all: 16 })]}
        >
          <Text modifiers={[font({ family: "BricolageGrotesque-Bold", size: 15 }), foregroundStyle(text)]}>{emptyCopy}</Text>
        </VStack>
      ) : (
        <VStack
          alignment="leading"
          spacing={6}
          // Presupuesto vertical (widget mediano con contentMarginsDisabled = 158pt):
          // padding 10+12 (el "labio" de 3pt ocupa el fondo) = 136 útiles;
          // encabezado ~22 + 6 + 3 filas de 32 + 2 espacios de 4 = ~132. NO subir
          // la altura de fila ni el padding sin rehacer esta cuenta: se corta la 3ª fila.
          modifiers={[
            frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "topLeading" }),
            padding({ top: 10, bottom: 12, leading: 14, trailing: 14 }),
          ]}
        >
          <HStack modifiers={[frame({ maxWidth: Infinity })]}>
            <Text
              modifiers={[
                frame({ maxWidth: Infinity, alignment: "leading" }),
                font({ family: "BricolageGrotesque-Bold", size: 13 }),
                foregroundStyle(text),
              ]}
            >
              {dateLabel}
            </Text>
            <Text
              modifiers={[
                font({ family: "BricolageGrotesque-Bold", size: 11 }),
                foregroundStyle(accentText),
                padding({ horizontal: 10, vertical: 4 }),
                background(accentSoft, shapes.capsule()),
              ]}
            >
              {`${doneCount} de ${total}`}
            </Text>
          </HStack>

          <VStack spacing={4}>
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
