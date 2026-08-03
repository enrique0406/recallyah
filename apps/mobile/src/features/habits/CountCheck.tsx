import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Check } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";

// Check CONTADOR (CountCheck del web): 1 vez/día → checkbox (aro que se llena +
// tick); varias veces → anillo SEGMENTADO (un arco por vez, X/N al centro). Al
// tocar abre el medio-modal para registrar. Reemplaza al AnimatedCheck binario.
export function CountCheck({
  count,
  target,
  onOpen,
  disabled = false,
}: {
  count: number;
  target: number;
  onOpen: () => void;
  disabled?: boolean;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  const boxStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePress = () => {
    if (disabled) return;
    if (!reduce) {
      // "Dopamine moment": el check rebota al marcar.
      scale.value = withSequence(
        withTiming(0.86, { duration: 90 }),
        withSpring(1, { damping: 6, stiffness: 200 }),
      );
    }
    onOpen();
  };

  const SIZE = 30;
  const STROKE = 4;
  const r = (SIZE - STROKE) / 2;
  const C = 2 * Math.PI * r;
  const center = SIZE / 2;
  const n = Math.max(1, target);
  const filled = Math.min(Math.max(0, count), n);
  const multi = n > 1;
  const done = count >= target;

  // 1 vez → aro continuo; varias → segmentado (un arco por vez con gap).
  const seg = C / n;
  const gap = multi ? Math.min(3.2, seg * 0.3) : 0;
  const dash = Math.max(0.5, seg - gap);
  const trackDash = multi ? [dash, gap] : undefined;
  // Relleno: dibuja solo los primeros `filled` segmentos (patrón + hueco final).
  const fillDash = multi
    ? filled > 0
      ? [...Array.from({ length: filled }, () => [dash, gap]).flat(), 0, C]
      : [0, C]
    : [C * (filled / n), C];

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={tr("habits.countCheck.a11y", { count, target })}
      style={styles.wrap}
    >
      <Animated.View style={[styles.box, disabled && styles.disabled, boxStyle]}>
      <Svg width={SIZE} height={SIZE}>
        {done ? (
          <Circle cx={center} cy={center} r={r + STROKE / 2} fill={t.colors.accent} />
        ) : null}
        <G transform={`rotate(-90 ${center} ${center})`}>
          {!done ? (
            <Circle
              cx={center}
              cy={center}
              r={r}
              fill="none"
              stroke={t.colors.surface2}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={trackDash}
            />
          ) : null}
          {!done ? (
            <Circle
              cx={center}
              cy={center}
              r={r}
              fill="none"
              stroke={t.colors.accentText}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={fillDash}
            />
          ) : null}
        </G>
      </Svg>
      <View style={styles.center} pointerEvents="none">
        {done ? (
          <Check size={17} color={t.colors.onAccent} strokeWidth={3.4} />
        ) : multi ? (
          <Text style={styles.num}>{count}</Text>
        ) : null}
      </View>
      </Animated.View>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { width: 30, height: 30, alignItems: "center", justifyContent: "center" },
    box: { width: 30, height: 30, alignItems: "center", justifyContent: "center" },
    disabled: { opacity: 0.4 },
    center: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: "center",
      justifyContent: "center",
    },
    num: { fontSize: 13, fontFamily: brandFonts.h800, color: t.colors.text },
  });
