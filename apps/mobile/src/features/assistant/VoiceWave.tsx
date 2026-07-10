import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useTheme } from "../../theme/useTheme";

// Alturas de las 5 barras (px) y stagger, calcados de `.chat-wave` del web.
const BARS = [6, 12, 9, 14, 8];
const STAGGER_MS = 120;
const HALF_MS = 350; // chatWave dura 0.7s: 0.5 → 1.4 → 0.5

function Bar({
  height,
  delay,
  active,
  color,
}: {
  height: number;
  delay: number;
  active: boolean;
  color: string;
}) {
  const scale = useSharedValue(1);

  useEffect(() => {
    cancelAnimation(scale);
    const easing = Easing.inOut(Easing.ease);
    if (active) {
      // El `duration: 0` fija el 0.5 inicial sin animar, así el stagger arranca
      // desde el mismo punto que el keyframe del web.
      scale.value = withSequence(
        withTiming(0.5, { duration: 0 }),
        withDelay(
          delay,
          withRepeat(
            withSequence(
              withTiming(1.4, { duration: HALF_MS, easing }),
              withTiming(0.5, { duration: HALF_MS, easing }),
            ),
            -1,
            false,
          ),
        ),
      );
    } else {
      scale.value = withTiming(1, { duration: 150 });
    }
  }, [active, delay, scale]);

  const animated = useAnimatedStyle(() => ({
    transform: [{ scaleY: scale.value }],
  }));

  return (
    <Animated.View
      style={[styles.bar, { height, backgroundColor: color }, animated]}
    />
  );
}

/** Onda de audio de 5 barras. Late mientras `recording`. */
export function VoiceWave({ recording }: { recording: boolean }) {
  const t = useTheme();
  return (
    <View style={styles.row} pointerEvents="none">
      {BARS.map((h, i) => (
        <Bar
          key={i}
          height={h}
          delay={i * STAGGER_MS}
          active={recording}
          color={t.colors.textSoft}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2.5,
  },
  bar: { width: 3, borderRadius: 999 },
});
