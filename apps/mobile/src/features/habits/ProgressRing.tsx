import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useTheme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Anillo de progreso de "cumplimiento de hoy" (ProgressRing del web). Track
// neutro + arco de acento que arranca a las 12 en punto. El arco ANIMA (se
// llena) al montar y en cada cambio de ratio — el arco corre en el UI thread.
export function ProgressRing({
  ratio,
  label,
  size = 84,
  stroke = 9,
}: {
  ratio: number;
  label: string;
  size?: number;
  stroke?: number;
}) {
  const t = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const center = size / 2;
  const progress = useSharedValue(0); // arranca en 0 → anima al valor real

  useEffect(() => {
    const clamped = Math.max(0, Math.min(1, ratio));
    progress.value = withTiming(clamped, { duration: 600, easing: Easing.out(Easing.cubic) });
  }, [ratio, progress]);

  const arcProps = useAnimatedProps(() => ({
    strokeDashoffset: c * (1 - progress.value),
  }));

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={center} cy={center} r={r} fill="none" stroke={t.colors.surface2} strokeWidth={stroke} />
        <AnimatedCircle
          cx={center}
          cy={center}
          r={r}
          fill="none"
          stroke={t.colors.accentText}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          animatedProps={arcProps}
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>
      <View style={styles.label}>
        <Text style={{ fontFamily: brandFonts.h800, fontSize: 19, color: t.colors.text }}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
});
