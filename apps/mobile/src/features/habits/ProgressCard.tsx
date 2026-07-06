import { useMemo } from "react";
import {
  Image,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from "react-native";
import type { Completion, Item } from "@recallyah/schemas";
import { Flame } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { todayProgress, weeklyTrend } from "../../domain/metrics";
import { currentStreak } from "./streak";
import { ProgressRing } from "./ProgressRing";
import { brandFonts } from "../../theme/fonts";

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
  // Gecko relativo al ancho de pantalla (web: clamp(80px, 26vw, 112px)), para que
  // escale con el dispositivo en vez de un tamaño fijo.
  const { width } = useWindowDimensions();
  const geckoSize = Math.round(Math.min(112, Math.max(80, width * 0.26)));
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
        style={[styles.gecko, { width: geckoSize, height: geckoSize }]}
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
      fontFamily: brandFonts.h700,
      letterSpacing: 0.5,
      textTransform: "uppercase",
      color: t.colors.textSoft,
      marginBottom: 2,
    },
    big: { fontSize: 16, fontFamily: brandFonts.h700, color: t.colors.text },
    row: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
    rowText: { fontSize: 13, fontFamily: brandFonts.body600, color: t.colors.textSoft },
    arrow: { fontSize: 15, fontFamily: brandFonts.h800, width: 15, textAlign: "center" },
    gecko: {
      // En el flujo (no absolute): ocupa su propio espacio, así el texto se
      // acomoda a su lado en vez de quedar tapado. Pegado a la esquina inferior
      // derecha con márgenes negativos que se comen el padding del card.
      alignSelf: "flex-end",
      marginRight: -16,
      marginBottom: -16,
    },
  });
