import type React from "react";
import { FlexWidget, TextWidget, type ColorProp } from "react-native-android-widget";
import type { TodayEventRow } from "../src/widgets/resolveTodayEventsWidget";
import { brandFonts } from "../src/theme/fonts";

// Todo relativo al tamaño REAL de esta instancia (`width`/`height`, en dp) —
// nada en px fijos, mismo criterio que los demás widgets 4×2 nuevos.
//
// `scale` (no `width` directo) para todo lo que consume espacio VERTICAL:
// con hasta 3 filas de evento (MAX_ROWS en resolveTodayEventsWidget.ts) más
// cabecera, este es el más sensible al alto real de los 4 — si el widget
// real sale proporcionalmente más ancho que alto que el marco de referencia
// de referencia (364×170), dimensionar contra `width` desborda el alto
// disponible y las filas se recortan.
const REF_ASPECT = 364 / 170;
const CORNER_RADIUS_FRAC = 0.235;
const PADDING_FRAC = 0.038;
const ROW_HEIGHT_FRAC = 0.1;
const ROW_GAP_FRAC = 0.014;
const CHECK_FRAC = 0.05;
const DATE_FONT_FRAC = 0.036;
const PILL_FONT_FRAC = 0.03;
const NAME_FONT_FRAC = 0.036;
const TIME_FONT_FRAC = 0.028;
const EMPTY_FONT_FRAC = 0.045;

export interface RecallyahTodayEventsWidgetProps {
  dateLabel: string;
  emptyCopy: string;
  doneCount: number;
  total: number;
  rows: readonly TodayEventRow[];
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
  width: number;
  height: number;
}

// react-native-android-widget no soporta `textDecorationLine` (sin
// tachado real, a diferencia de iOS): "hecho" se distingue con color
// atenuado + peso normal, MISMO criterio que ya usaba este archivo.
function EventRow({
  row,
  scale,
  surface2,
  text,
  textFaint,
  accent,
  accentText,
  onAccent,
}: {
  row: TodayEventRow;
  scale: number;
  surface2: string;
  text: string;
  textFaint: string;
  accent: string;
  accentText: string;
  onAccent: string;
}) {
  const rowHeight = Math.round(scale * ROW_HEIGHT_FRAC);
  const checkSize = Math.round(scale * CHECK_FRAC);
  const tinted = !!row.tagColor;
  const rowBg = tinted ? (row.tagColor as string) : surface2;
  const ink = tinted ? (row.tagInk ?? text) : text;
  const inkSoft = tinted ? (row.tagInkSoft ?? textFaint) : textFaint;

  return (
    <FlexWidget
      style={{
        width: "match_parent",
        height: rowHeight,
        borderRadius: Math.round(rowHeight * 0.4),
        backgroundColor: rowBg as ColorProp,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: Math.round(scale * 0.028),
        marginBottom: Math.round(scale * ROW_GAP_FRAC),
      }}
    >
      {row.done ? (
        <FlexWidget
          style={{
            width: checkSize,
            height: checkSize,
            borderRadius: checkSize / 2,
            backgroundColor: accent as ColorProp,
            alignItems: "center",
            justifyContent: "center",
            marginRight: Math.round(scale * 0.024),
          }}
        >
          <TextWidget text="✓" maxLines={1} style={{ fontSize: Math.round(checkSize * 0.55), color: onAccent as ColorProp }} />
        </FlexWidget>
      ) : (
        <FlexWidget
          style={{
            width: checkSize,
            height: checkSize,
            borderRadius: checkSize / 2,
            borderWidth: Math.max(1, Math.round(checkSize * 0.09)),
            borderColor: accentText as ColorProp,
            marginRight: Math.round(scale * 0.024),
          }}
        />
      )}

      {/* width:0 + flex:1: sin `width:0`, `layout_weight` mide el contenido al
          ancho NATURAL y recién reparte el sobrante — un nombre de evento
          largo podía empujar el borde de la fila. */}
      <FlexWidget style={{ width: 0, flex: 1, flexDirection: "column" }}>
        <TextWidget
          text={row.name}
          maxLines={1}
          truncate="END"
          style={{
            fontSize: Math.round(scale * NAME_FONT_FRAC),
            ...(row.done ? { fontWeight: "normal" as const } : { fontFamily: brandFonts.h700 }),
            color: (row.done ? inkSoft : ink) as ColorProp,
          }}
        />
        {row.timeLabel ? (
          <TextWidget
            text={row.timeLabel}
            maxLines={1}
            style={{ fontSize: Math.round(scale * TIME_FONT_FRAC), color: inkSoft as ColorProp }}
          />
        ) : null}
      </FlexWidget>
    </FlexWidget>
  );
}

export function RecallyahTodayEventsWidget({
  dateLabel,
  emptyCopy,
  doneCount,
  total,
  rows,
  deepLink,
  surface,
  surface2,
  border,
  cardLip,
  text,
  textFaint,
  accent,
  accentSoft,
  accentText,
  onAccent,
  width,
  height,
}: RecallyahTodayEventsWidgetProps): React.JSX.Element {
  const scale = Math.min(width, height * REF_ASPECT);
  const cornerRadius = Math.round(Math.min(width, height) * CORNER_RADIUS_FRAC);
  const padding = Math.round(scale * PADDING_FRAC);

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: deepLink }}
      accessibilityLabel={total === 0 ? emptyCopy : `${dateLabel}. ${doneCount} de ${total}`}
      style={{
        width: "match_parent",
        height: "match_parent",
        borderRadius: cornerRadius,
        overflow: "hidden",
        backgroundColor: surface as ColorProp,
        borderWidth: 1,
        borderColor: border as ColorProp,
        borderBottomWidth: 3,
        borderBottomColor: cardLip as ColorProp,
        padding,
        flexDirection: "column",
        justifyContent: total === 0 ? "center" : "flex-start",
      }}
    >
      {total === 0 ? (
        <TextWidget
          text={emptyCopy}
          maxLines={2}
          truncate="END"
          style={{ fontSize: Math.round(scale * EMPTY_FONT_FRAC), fontFamily: brandFonts.h700, color: text as ColorProp }}
        />
      ) : (
        <>
          <FlexWidget
            style={{ width: "match_parent", flexDirection: "row", alignItems: "center", marginBottom: Math.round(scale * 0.022) }}
          >
            <FlexWidget style={{ width: 0, flex: 1 }}>
              <TextWidget
                text={dateLabel}
                maxLines={1}
                truncate="END"
                style={{ fontSize: Math.round(scale * DATE_FONT_FRAC), fontFamily: brandFonts.h700, color: text as ColorProp }}
              />
            </FlexWidget>
            <TextWidget
              text={`${doneCount} de ${total}`}
              maxLines={1}
              style={{
                fontSize: Math.round(scale * PILL_FONT_FRAC),
                fontFamily: brandFonts.h700,
                color: accentText as ColorProp,
                backgroundColor: accentSoft as ColorProp,
                borderRadius: 999,
                paddingHorizontal: Math.round(scale * 0.028),
                paddingVertical: Math.round(scale * 0.011),
              }}
            />
          </FlexWidget>

          <FlexWidget style={{ width: "match_parent", flexDirection: "column" }}>
            {rows.map((row) => (
              <EventRow
                key={row.id}
                row={row}
                scale={scale}
                surface2={surface2}
                text={text}
                textFaint={textFaint}
                accent={accent}
                accentText={accentText}
                onAccent={onAccent}
              />
            ))}
          </FlexWidget>
        </>
      )}
    </FlexWidget>
  );
}
