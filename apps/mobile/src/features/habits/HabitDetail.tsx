import { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import type { Completion, HabitTargetType, Item } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { SegmentedTabs } from "../../components";
import { currentStreak } from "./streak";
import { bestStreak, consistency30d, heatmap } from "../../domain/metrics";
import { stripTags } from "./tags";
import { Heatmap } from "./Heatmap";
import { StatBox } from "./StatBox";
import { useToggleDay } from "./useToggleDay";
import { useItemMutations } from "../routines/mutations";

const TARGET_LABELS: Record<HabitTargetType, string> = {
  daily: "Todos los días",
  days_per_week: "Días por semana",
  specific_days: "Días específicos",
};

type Span = "30" | "90";
const SPAN_OPTIONS = [
  { key: "30" as Span, label: "30 días" },
  { key: "90" as Span, label: "90 días" },
];

// Detalle de un hábito (Fase 2b): stats de constancia + heatmap corregible +
// acciones. Portado de HabitDetailContent del web, enfocado en el progreso
// (editar objetivo/tags se hace desde la rutina). `onClose` cierra la pantalla.
export function HabitDetail({
  item,
  completions,
  onClose,
}: {
  item: Item;
  completions: Completion[];
  onClose: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [span, setSpan] = useState<Span>("30");
  const toggleDay = useToggleDay();
  const { updateItem, archiveItem } = useItemMutations();

  const streak = currentStreak(item, completions);
  const best = bestStreak(item, completions);
  const consistency = consistency30d(item, completions);
  const cells = useMemo(
    () => heatmap(item, completions, span === "30" ? 30 : 90),
    [item, completions, span],
  );

  const name = stripTags(item.text) || item.text;
  const targetType = item.target?.type ?? "daily";

  const confirmUnfollow = () =>
    Alert.alert(
      "Dejar de seguir",
      "El ítem sigue en tus rutinas, pero deja de contarse como hábito.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Dejar de seguir",
          onPress: () => {
            updateItem(item.id, { isHabit: false });
            onClose();
          },
        },
      ],
    );

  const confirmArchive = () =>
    Alert.alert("Archivar hábito", "Se pausa y sale de tus listas. Podés reactivarlo luego.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Archivar",
        style: "destructive",
        onPress: () => {
          archiveItem(item.id);
          onClose();
        },
      },
    ]);

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title}>{name}</Text>
        <Text style={styles.sub}>
          🔥 Hábito · {TARGET_LABELS[targetType]}
        </Text>
      </View>

      <View style={styles.statGrid}>
        <StatBox value={streak} suffix=" 🔥" label="Racha actual" />
        <StatBox value={best} label="Mejor racha" />
        <StatBox value={`${consistency}%`} label="Consistencia 30d" />
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Mapa de calor</Text>
        </View>
        <SegmentedTabs value={span} options={SPAN_OPTIONS} onChange={setSpan} />
        <View style={styles.heatWrap}>
          <Heatmap cells={cells} onToggle={(day) => toggleDay(item.id, day)} />
        </View>
        <Text style={styles.hint}>Tocá una celda para corregir un día.</Text>
      </View>

      <View style={styles.actions}>
        <Pressable style={styles.action} onPress={confirmUnfollow}>
          <Text style={styles.actionText}>Dejar de seguir como hábito</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={confirmArchive}>
          <Text style={[styles.actionText, styles.danger]}>Archivar / pausar</Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.spacing.xl },
    header: { gap: t.spacing.xs },
    title: {
      fontSize: t.fontSize.title,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      letterSpacing: t.letterSpacing.tight,
    },
    sub: { fontSize: t.fontSize.body, fontFamily: brandFonts.body, color: t.colors.textSoft },
    statGrid: { flexDirection: "row", gap: t.spacing.md },
    section: { gap: t.spacing.md },
    sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    sectionTitle: {
      fontSize: t.fontSize.card,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
    },
    heatWrap: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      padding: t.spacing.lg,
      ...t.shadow.card,
    },
    hint: { fontSize: t.fontSize.small, color: t.colors.textFaint },
    actions: { gap: t.spacing.sm },
    action: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      paddingVertical: 14,
      paddingHorizontal: t.spacing.lg,
      alignItems: "center",
    },
    actionText: {
      fontSize: t.fontSize.button,
      fontWeight: t.fontWeight.bold,
      color: t.colors.text,
    },
    danger: { color: t.colors.dangerText },
  });
