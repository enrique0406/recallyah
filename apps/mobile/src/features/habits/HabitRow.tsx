import { memo, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import type { Item, Tag } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { tagInk } from "../../theme/theme";
import { AnimatedCheck } from "./AnimatedCheck";
import { colorForTag, hexToRgb, stripTags } from "./tags";

interface Props {
  item: Item;
  done: boolean;
  streak: number;
  tags: Tag[];
  onToggle: () => void;
}

// Fila de hábito (DESIGN-TOKENS §6.2): card con check a la izquierda + cuerpo
// (nombre, racha 🔥, chips de #tag). El color del chip sale del tag; si no está
// en el store cae al acento. memo: togglear un item no re-renderiza las demás.
function HabitRowBase({ item, done, streak, tags, onToggle }: Props) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();
  const name = stripTags(item.text) || item.text;
  const itemTags = item.tags ?? [];

  return (
    <View style={styles.card}>
      <AnimatedCheck done={done} onToggle={onToggle} />
      <Pressable
        style={({ pressed }) => [styles.body, pressed && styles.bodyPressed]}
        onPress={() => router.push({ pathname: "/habito/[id]", params: { id: item.id } })}
        accessibilityRole="button"
        accessibilityLabel={`Ver detalle de ${name}`}
      >
        <Text style={[styles.name, done && styles.nameDone]} numberOfLines={2}>
          {name}
        </Text>
        <View style={styles.meta}>
          <Text style={styles.streak}>
            🔥 {streak} {streak === 1 ? "día" : "días"}
          </Text>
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
      </Pressable>
    </View>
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
      borderRadius: t.radius.md,
      paddingVertical: 14,
      paddingHorizontal: t.spacing.lg,
      ...t.shadow.card,
    },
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
      color: t.colors.textFaint,
      textDecorationLine: "line-through",
    },
    meta: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: t.spacing.sm,
    },
    streak: {
      fontSize: t.fontSize.body,
      fontWeight: t.fontWeight.heavy,
      color: t.colors.streak,
    },
    chip: {
      paddingVertical: 2,
      paddingHorizontal: 8,
      borderRadius: t.radius.pill,
    },
    chipText: {
      fontSize: t.fontSize.meta,
      fontWeight: t.fontWeight.bold,
    },
  });
