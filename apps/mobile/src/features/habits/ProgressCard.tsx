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
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { todayProgress } from "../../domain/metrics";
import { ProgressRing } from "./ProgressRing";
import { brandFonts } from "../../theme/fonts";

const GECKOS: Record<number, ImageSourcePropType> = {
  1: require("../../../assets/motivational/lagarto1.png"),
  2: require("../../../assets/motivational/lagarto2.png"),
  3: require("../../../assets/motivational/lagarto3.png"),
  4: require("../../../assets/motivational/lagarto4.png"),
  5: require("../../../assets/motivational/lagarto5.png"),
};

function motivationalGecko(ratio: number, total: number): ImageSourcePropType {
  if (total === 0) return GECKOS[1];
  if (ratio >= 1) return GECKOS[5];
  if (ratio >= 0.7) return GECKOS[3];
  if (ratio >= 0.4) return GECKOS[4];
  return GECKOS[2];
}

// Card de progreso de hoy: anillo + conteo + gecko. Sin textos debajo de la línea.
export function ProgressCard({
  habits,
  completions,
}: {
  habits: Item[];
  completions: Completion[];
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { width } = useWindowDimensions();
  const geckoSize = Math.round(Math.min(width * 0.3, Math.max(width * 0.22, 72)));
  const ringSize = Math.round(Math.min(width * 0.22, 96));
  const progress = useMemo(() => todayProgress(habits, completions), [habits, completions]);

  return (
    <View style={styles.card}>
      <Text style={styles.label}>{tr("tabs.progreso.titulo")}</Text>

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
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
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
      lineHeight: 32,
    },
    bigSub: {
      fontSize: 14,
      fontFamily: brandFonts.body600,
      color: t.colors.textSoft,
      marginTop: 1,
    },
    geckoSlot: {
      alignSelf: "flex-end",
    },
    gecko: {
      width: "100%",
      height: "100%",
    },
  });
