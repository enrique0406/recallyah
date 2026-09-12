import { memo, useMemo } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useRouter } from "expo-router";
import { Lock } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import type { Item, Tag } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { tagInk } from "../../theme/theme";
import { heatmapFrom, type CompletionIndex } from "../../domain/metrics";
import { todayKey } from "../../domain/dates";
import { vw } from "../../theme/scale";
import { CountCheck } from "./CountCheck";
import { useCompleteCheck } from "./useCompleteCheck";
import { colorForTag, hexToRgb, stripTags } from "./tags";
import { SwipeRow } from "../../shell/SwipeRow";
import { dialogConfirm } from "../../shell/dialog";
import { useItemMutations } from "../routines/mutations";

interface Props {
  item: Item;
  count: number;
  target: number;
  tags: Tag[];
  /** Índice de completions (ref estable por snapshot): la fila deriva de acá sus
   * últimos 14 días en O(14), sin recorrer las ~950 completions. */
  index: CompletionIndex;
  /** Mantené presionado para reordenar (lo pasa DraggableFlatList). */
  onLongPress?: () => void;
  /** true mientras se está arrastrando esta fila. */
  dragging?: boolean;
}

// Fila de hábito: check a la izquierda + nombre, #tags y cuadritos de los
// últimos 14 días (sin caja ni racha). memo: un toggle no re-renderiza las demás.
function HabitRowBase({ item, count, target, tags, index, onLongPress, dragging }: Props) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const { width } = useWindowDimensions();
  const styles = useMemo(() => makeStyles(t, width), [t, width]);
  const today = todayKey();
  const router = useRouter();
  const completeCheck = useCompleteCheck();
  const { archiveItem } = useItemMutations();
  const done = count >= target;
  const name = stripTags(item.text) || item.text;
  const itemTags = item.tags ?? [];
  // Mini-heatmap de los últimos 14 días (mismo cálculo que el detalle).
  const cells = useMemo(() => heatmapFrom(item, index, 14), [item, index]);

  // Misma "herencia" que la card de rutina (ItemCard): la card se tiñe con el
  // color del primer tag; el texto va en su tono oscurecido para contraste.
  const firstHex = itemTags.length ? colorForTag(itemTags[0], tags) : null;
  const tinted = !!firstHex;
  const ink = firstHex ? tagInk(hexToRgb(firstHex)) : t.colors.text;

  const confirmArchive = async () => {
    const ok = await dialogConfirm({
      title: tr("tabs.habitRow.pausarTitulo"),
      message: tr("tabs.habitRow.pausarMensaje"),
      confirmText: tr("tabs.habitRow.pausar"),
    });
    if (ok) archiveItem(item.id);
  };

  return (
    <SwipeRow onSwipeRight={() => completeCheck(item)} onSwipeLeft={confirmArchive} disabled={dragging}>
      <View
        style={[
          styles.card,
          tinted && { backgroundColor: firstHex!, borderColor: "transparent" },
          dragging && styles.cardDragging,
        ]}
      >
        <CountCheck count={count} target={target} onOpen={() => completeCheck(item)} />
      <Pressable
        style={({ pressed }) => [styles.body, pressed && styles.bodyPressed]}
        onPress={() => router.push({ pathname: "/habito/[id]", params: { id: item.id } })}
        onLongPress={onLongPress}
        delayLongPress={220}
        accessibilityRole="button"
        accessibilityLabel={tr("tabs.habitRow.verDetalle", { name })}
      >
        <Text style={[styles.name, { color: ink }, done && styles.nameDone]} numberOfLines={2}>
          {name}
        </Text>
        <View style={styles.meta}>
          {/* Congelado por el plan gratis: se ve y conserva TODO su historial, pero no
              se puede completar. El candado explica por qué el check no responde —
              sin él, la tarjeta parece rota. */}
          {item.frozen ? (
            <View style={styles.frozenChip}>
              <Lock size={11} color={t.colors.textFaint} />
              <Text style={styles.frozenText}>{tr("tabs.habitRow.congelado")}</Text>
            </View>
          ) : null}
          {itemTags.map((tag) => {
            const hex = colorForTag(tag, tags);
            const bg = hex ?? t.colors.accentSoft;
            const ink = hex ? tagInk(hexToRgb(hex)) : t.colors.accentText;
            return (
              <View key={tag} style={[styles.chip, { backgroundColor: bg }]}>
                <Text style={[styles.chipText, { color: ink }]}>#{tag}</Text>
              </View>
            );
          })}
        </View>

        {/* Mini-heat: bandeja suave + celdas llenas (no recuadros vacíos).
            El último es hoy: lleva el anillo de acento. */}
        <View style={[styles.miniHeat, tinted && styles.miniHeatOnTint]}>
          {cells.map((c) => {
            const emptyOnTint = tinted && c.level === 0;
            return (
              <View
                key={c.day}
                style={[
                  styles.miniCell,
                  {
                    backgroundColor: emptyOnTint
                      ? "rgba(255,255,255,0.34)"
                      : t.heat[c.level],
                  },
                  c.level >= 3 && styles.miniCellDone,
                  c.day === today && styles.miniCellToday,
                  !c.isTarget && styles.miniCellOff,
                ]}
              />
            );
          })}
        </View>
      </Pressable>
      </View>
    </SwipeRow>
  );
}

export const HabitRow = memo(HabitRowBase);

const makeStyles = (t: Theme, width = 390) => {
  const cell = vw(width, 0.028, { min: 10, max: 13 });
  const gap = vw(width, 0.01, { min: 3, max: 5 });
  return StyleSheet.create({
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.md,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.md,
      paddingVertical: 14,
      paddingHorizontal: t.spacing.lg,
      ...t.shadow.card,
    },
    cardDragging: { borderColor: t.colors.accent, ...t.shadow.raised },
    body: {
      flex: 1,
      minWidth: 0,
      gap: 5,
    },
    bodyPressed: {
      opacity: 0.6,
    },
    name: {
      fontSize: t.fontSize.card,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
      lineHeight: 20,
    },
    nameDone: {
      textDecorationLine: "line-through",
      opacity: 0.5,
    },
    meta: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: t.spacing.sm,
    },
    frozenChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: t.colors.surface2,
      borderRadius: t.radius.pill,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    frozenText: {
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.body600,
      color: t.colors.textFaint,
    },
    chip: {
      paddingVertical: 2,
      paddingHorizontal: 8,
      borderRadius: t.radius.pill,
    },
    chipText: {
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.h700,
    },
    miniHeat: {
      flexDirection: "row",
      gap,
      alignSelf: "flex-start",
      marginTop: 4,
      paddingVertical: 5,
      paddingHorizontal: 6,
      backgroundColor: t.colors.surface2,
      borderRadius: 8,
    },
    miniHeatOnTint: {
      backgroundColor: "rgba(0,0,0,0.12)",
    },
    miniCell: {
      width: cell,
      height: cell,
      borderRadius: Math.max(3, Math.round(cell * 0.28)),
    },
    // Labio "sticker" en los días cumplidos (mismo patrón que las cards).
    miniCellDone: {
      borderBottomWidth: 2,
      borderBottomColor: "#15803d",
    },
    miniCellToday: {
      borderWidth: 1.5,
      borderColor: t.colors.accent,
    },
    miniCellOff: {
      opacity: 0.38,
    },
  });
};
