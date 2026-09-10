import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { Flag } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";

/** Barra de días hacia 3 meses. La bandera es la llegada, no un aviso del SO. */
export function GoalProgressBar({
  ratio,
  arrived,
  compact = false,
  tone = "theme",
}: {
  ratio: number;
  arrived: boolean;
  compact?: boolean;
  /** `sticker` = tarjeta clara in-app (no sigue el tema oscuro). */
  tone?: "theme" | "sticker";
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t, compact, tone), [t, compact, tone]);
  const fill = Math.max(0, Math.min(1, ratio));
  const flagColor = arrived
    ? tone === "sticker"
      ? "#fff"
      : t.colors.onAccent
    : tone === "sticker"
      ? "#2e7d24"
      : t.colors.accent;

  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fill * 100) }}
    >
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${fill * 100}%` }]} />
      </View>
      <View style={[styles.flagWrap, arrived && styles.flagArrived]}>
        <Flag
          size={compact ? 14 : 16}
          color={flagColor}
          fill={arrived ? flagColor : "transparent"}
        />
      </View>
    </View>
  );
}

const makeStyles = (t: Theme, compact: boolean, tone: "theme" | "sticker") =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: compact ? 8 : 10,
    },
    track: {
      flex: 1,
      height: compact ? 8 : 10,
      borderRadius: 99,
      backgroundColor: tone === "sticker" ? "rgba(88,194,74,0.18)" : t.colors.surface2,
      overflow: "hidden",
    },
    fill: {
      height: "100%",
      borderRadius: 99,
      backgroundColor: tone === "sticker" ? "#58c24a" : t.colors.accent,
    },
    flagWrap: {
      width: compact ? 26 : 30,
      height: compact ? 26 : 30,
      borderRadius: 99,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: tone === "sticker" ? "rgba(88,194,74,0.16)" : t.colors.accentSoft,
      borderWidth: 1,
      borderColor: tone === "sticker" ? "#58c24a" : t.colors.accent,
    },
    flagArrived: {
      backgroundColor: tone === "sticker" ? "#58c24a" : t.colors.accent,
      borderColor: tone === "sticker" ? "#3d9a34" : t.colors.accentDeep,
    },
  });
