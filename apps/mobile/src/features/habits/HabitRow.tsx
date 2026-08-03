import { memo, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Lock } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import type { Item, Tag } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { tagInk } from "../../theme/theme";
import { heatmapFrom, type CompletionIndex } from "../../domain/metrics";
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
  streak: number;
  tags: Tag[];
  /** Índice de completions (ref estable por snapshot): la fila deriva de acá sus
   * últimos 14 días en O(14), sin recorrer las ~950 completions. */
  index: CompletionIndex;
  /** Mantené presionado para reordenar (lo pasa DraggableFlatList). */
  onLongPress?: () => void;
  /** true mientras se está arrastrando esta fila. */
  dragging?: boolean;
}

// Fila de hábito (DESIGN-TOKENS §6.2): card con check contador a la izquierda +
// cuerpo (nombre, racha 🔥, chips de #tag). El color del chip sale del tag; si no
// está en el store cae al acento. memo: togglear un item no re-renderiza las demás.
function HabitRowBase({ item, count, target, streak, tags, index, onLongPress, dragging }: Props) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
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
          ) : (
            <Text style={styles.streak}>🔥 {tr("tabs.habitRow.dias", { count: streak })}</Text>
          )}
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

        {/* Cuadritos: track neutro para que se vean también en tarjetas teñidas
            por el color del tag (si no, las celdas se camuflan en el fondo). */}
        <View style={styles.miniHeat}>
          {cells.map((c) => (
            <View
              key={c.day}
              style={[
                styles.miniCell,
                { backgroundColor: t.heat[c.level] },
                !c.isTarget && styles.miniCellOff,
              ]}
            />
          ))}
        </View>
      </Pressable>
      </View>
    </SwipeRow>
  );
}

export const HabitRow = memo(HabitRowBase);

const makeStyles = (t: Theme) =>
  StyleSheet.create({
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
    streak: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.h800,
      color: t.colors.streak,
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
      gap: 3,
      alignSelf: "flex-start",
      marginTop: 2,
      padding: 4,
      borderRadius: 7,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    miniCell: {
      width: 9,
      height: 9,
      borderRadius: 2,
    },
    miniCellOff: {
      opacity: 0.4,
    },
  });
