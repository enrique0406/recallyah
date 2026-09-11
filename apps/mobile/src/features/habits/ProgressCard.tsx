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
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { todayProgress, weeklyTrend } from "../../domain/metrics";
import { currentStreakFrom, type DaysByItem } from "./streak";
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
  daysByItem,
}: {
  habits: Item[];
  completions: Completion[];
  /** Índice de días completados por item (ver useHabits): evita re-escanear. */
  daysByItem: DaysByItem;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  // Gecko relativo al ancho de pantalla, pero contenido: vive en la fila "hero"
  // junto al anillo, así que se mantiene chico para no robarle ancho al número.
  const { width } = useWindowDimensions();
  const geckoSize = Math.round(Math.min(width * 0.3, Math.max(width * 0.22, 72)));
  const ringSize = Math.round(Math.min(width * 0.22, 96));
  const progress = useMemo(() => todayProgress(habits, completions), [habits, completions]);
  const trend = useMemo(() => weeklyTrend(habits, completions), [habits, completions]);
  // Sin memo, esto recalculaba la racha de TODOS los hábitos (cada una un escaneo
  // de las ~950 completions) en cada render de la card.
  const activeStreaks = useMemo(
    () => habits.filter((h) => currentStreakFrom(h, daysByItem) > 0).length,
    [habits, daysByItem],
  );

  const arrow = trend === "up" ? "↑" : trend === "down" ? "↓" : "→";
  const arrowColor = trend === "up" ? t.colors.done : trend === "down" ? t.colors.danger : t.colors.textSoft;
  const trendText =
    trend === "up"
      ? tr("tabs.progreso.tendenciaSube")
      : trend === "down"
        ? tr("tabs.progreso.tendenciaBaja")
        : tr("tabs.progreso.tendenciaIgual");

  return (
    <View style={styles.card}>
      <Text style={styles.label}>{tr("tabs.progreso.titulo")}</Text>

      {/* Hero: anillo + conteo grande + gecko motivacional. */}
      <View style={styles.hero}>
        <ProgressRing
          ratio={progress.ratio}
          label={`${Math.round(progress.ratio * 100)}%`}
          size={ringSize}
          stroke={Math.max(7, Math.round(ringSize * 0.1))}
        />
        <View style={styles.heroText}>
          <Text style={styles.big}>
            {tr("tabs.progreso.deTotal", { done: progress.done, total: progress.total })}
          </Text>
          <Text style={styles.bigSub}>{tr("tabs.progreso.habito", { count: progress.total })}</Text>
        </View>
        <View
          style={[
            styles.geckoSlot,
            { width: geckoSize, height: geckoSize, marginRight: -Math.round(width * 0.04) },
          ]}
        >
          <Image
            source={motivationalGecko(progress.ratio, progress.total)}
            style={styles.gecko}
            resizeMode="contain"
          />
        </View>
      </View>

      <View style={styles.divider} />

      {/* Stats a ancho completo: acá el texto de tendencia ya no se parte. */}
      <View style={styles.metaGroup}>
        <View style={styles.metaRow}>
          <Flame size={16} color={t.colors.streak} />
          <Text style={styles.metaText}>
            {tr("tabs.progreso.rachasActivas", { count: activeStreaks })}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={[styles.arrow, { color: arrowColor }]}>{arrow}</Text>
          <Text style={styles.metaText}>{trendText}</Text>
        </View>
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      // Columna: eyebrow → hero → divisor → stats. Cada bloque a ancho completo,
      // así el texto tiene aire y no se parte en columnas angostas.
      gap: 14,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.lg,
      padding: 16,
      overflow: "hidden",
      ...t.shadow.card,
    },
    label: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      letterSpacing: 0.5,
      textTransform: "uppercase",
      color: t.colors.textSoft,
    },

    hero: { flexDirection: "row", alignItems: "center", gap: 16 },
    heroText: { flex: 1, minWidth: 0 },
    big: {
      fontSize: 26,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      lineHeight: 32, // Bricolage 800 clipa sin lineHeight holgado.
    },
    bigSub: {
      fontSize: 14,
      fontFamily: brandFonts.body600,
      color: t.colors.textSoft,
      marginTop: 1,
    },
    geckoSlot: {
      alignSelf: "flex-end",
      marginRight: "-4%",
      marginBottom: -8,
    },
    gecko: {
      width: "100%",
      height: "100%",
    },

    divider: { height: 1, backgroundColor: t.colors.border },

    metaGroup: { gap: 8 },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    metaText: {
      flex: 1,
      fontSize: 14,
      fontFamily: brandFonts.body600,
      color: t.colors.textSoft,
    },
    arrow: { fontSize: 16, fontFamily: brandFonts.h800, width: 16, textAlign: "center" },
  });
