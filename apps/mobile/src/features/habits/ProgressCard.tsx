import { useMemo } from "react";
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import type { Completion, Item } from "@recallyah/schemas";
import { Flame } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { todayProgress, weeklyTrend } from "../../domain/metrics";
import { currentStreak } from "./streak";
import { ProgressRing } from "./ProgressRing";

const GECKOS: Record<number, ImageSourcePropType> = {
  1: require("../../../assets/motivational/lagarto1.png"),
  2: require("../../../assets/motivational/lagarto2.png"),
  3: require("../../../assets/motivational/lagarto3.png"),
  4: require("../../../assets/motivational/lagarto4.png"),
  5: require("../../../assets/motivational/lagarto5.png"),
};

// Gecko motivacional según el % de hoy (mismo criterio que HabitsScreen del web).
function motivationalGecko(ratio: number, total: number): ImageSourcePropType {
  if (total === 0) return GECKOS[1];
  if (ratio >= 1) return GECKOS[5];
  if (ratio >= 0.7) return GECKOS[3];
  if (ratio >= 0.4) return GECKOS[4];
  return GECKOS[2];
}

// Card de progreso de hoy (SOLO hábitos): anillo + stats + gecko motivacional.
export function ProgressCard({
  habits,
  completions,
}: {
  habits: Item[];
  completions: Completion[];
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const progress = useMemo(() => todayProgress(habits, completions), [habits, completions]);
  const trend = useMemo(() => weeklyTrend(habits, completions), [habits, completions]);
  const activeStreaks = habits.filter((h) => currentStreak(h, completions) > 0).length;

  const arrow = trend === "up" ? "↑" : trend === "down" ? "↓" : "→";
  const arrowColor = trend === "up" ? t.colors.done : trend === "down" ? t.colors.danger : t.colors.textSoft;
  const trendText =
    trend === "up"
      ? "Vas mejor que la semana pasada"
      : trend === "down"
        ? "Bajaste vs la semana pasada"
        : "Igual que la semana pasada";

  return (
    <View style={styles.card}>
      <ProgressRing ratio={progress.ratio} label={`${Math.round(progress.ratio * 100)}%`} />
      <View style={styles.stats}>
        <Text style={styles.label}>PROGRESO DE HOY</Text>
        <Text style={styles.big}>
          {progress.done} de {progress.total} hábitos
        </Text>
        <View style={styles.row}>
          <Flame size={15} color={t.colors.streak} />
          <Text style={styles.rowText}>
            {activeStreaks} {activeStreaks === 1 ? "racha activa" : "rachas activas"}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={[styles.arrow, { color: arrowColor }]}>{arrow}</Text>
          <Text style={styles.rowText}>{trendText}</Text>
        </View>
      </View>
      <Image
        source={motivationalGecko(progress.ratio, progress.total)}
        style={styles.gecko}
        resizeMode="contain"
      />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.lg,
      padding: 16,
      overflow: "hidden",
      ...t.shadow.card,
    },
    stats: { flex: 1, minWidth: 0 },
    label: {
      fontSize: 12,
      fontWeight: t.fontWeight.bold,
      letterSpacing: 0.5,
      textTransform: "uppercase",
      color: t.colors.textSoft,
      marginBottom: 2,
    },
    big: { fontSize: 16, fontWeight: t.fontWeight.bold, color: t.colors.text },
    row: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
    rowText: { fontSize: 13, fontWeight: t.fontWeight.semibold, color: t.colors.textSoft },
    arrow: { fontSize: 15, fontWeight: t.fontWeight.heavy, width: 15, textAlign: "center" },
    gecko: {
      position: "absolute",
      right: -14,
      bottom: -14,
      width: 96,
      height: 96,
    },
  });
