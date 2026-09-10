import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Flag } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";

const FLAG_RED = "#e03d3d";
const FILL_MS = 900;
const FILL_EASING = Easing.out(Easing.cubic);

/** Barra de días hacia 3 meses. Bandera roja al final, sin círculo. */
export function GoalProgressBar({
  ratio,
  arrived,
  compact = false,
  tone = "theme",
  animate = false,
}: {
  ratio: number;
  arrived: boolean;
  compact?: boolean;
  /** `sticker` = tarjeta clara in-app (no sigue el tema oscuro). */
  tone?: "theme" | "sticker";
  /** Llena la barra al montar (aviso semanal). En Ajustes va apagado. */
  animate?: boolean;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t, compact, tone), [t, compact, tone]);
  const target = Math.max(0, Math.min(1, ratio));
  const fill = useSharedValue(animate ? 0 : target);

  useEffect(() => {
    if (!animate) {
      fill.value = target;
      return;
    }
    fill.value = 0;
    fill.value = withTiming(target, { duration: FILL_MS, easing: FILL_EASING });
  }, [animate, fill, target]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));

  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}
    >
      <View style={styles.track}>
        <Animated.View style={[styles.fill, fillStyle]} />
      </View>
      <Flag
        size={compact ? 18 : 20}
        color={FLAG_RED}
        fill={arrived ? FLAG_RED : "transparent"}
        strokeWidth={2.2}
      />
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
      backgroundColor: tone === "sticker" ? "rgba(224,61,61,0.12)" : t.colors.surface2,
      overflow: "hidden",
    },
    fill: {
      height: "100%",
      borderRadius: 99,
      backgroundColor: tone === "sticker" ? "#58c24a" : t.colors.accent,
    },
  });
