import { useEffect, useMemo } from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";

interface Props {
  done: boolean;
  onToggle: () => void;
  disabled?: boolean;
}

// Checkbox circular con el "dopamine moment" BÁSICO (DESIGN-TOKENS §7):
// vacío = aro; al marcar se rellena de acento + aparece el tick con un rebote
// del contenedor. Esta pasada NO incluye partículas ni sonido (pase posterior).
// Respeta reduce-motion (sin animación, cambio instantáneo).
export function AnimatedCheck({ done, onToggle, disabled = false }: Props) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const reduce = useReducedMotion();

  const progress = useSharedValue(done ? 1 : 0); // 0 = vacío, 1 = marcado
  const scale = useSharedValue(1); // rebote del contenedor al tocar

  useEffect(() => {
    const target = done ? 1 : 0;
    progress.value = reduce ? target : withTiming(target, { duration: 160 });
  }, [done, reduce, progress]);

  const handlePress = () => {
    if (disabled) return;
    if (!reduce) {
      scale.value = withSequence(
        withTiming(0.9, { duration: 90 }),
        withSpring(1, { damping: 6, stiffness: 200 }),
      );
    }
    onToggle();
  };

  const boxStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const fillStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.5 + progress.value * 0.5 }],
  }));
  const tickStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: progress.value }],
  }));

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done, disabled }}
      accessibilityLabel={done ? "Desmarcar hoy" : "Palomear hoy"}
    >
      <Animated.View style={[styles.box, disabled && styles.boxDisabled, boxStyle]}>
        <Animated.View style={[styles.fill, fillStyle]} />
        <Animated.Text style={[styles.tick, tickStyle]}>✓</Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    box: {
      width: 26,
      height: 26,
      borderRadius: t.radius.full,
      borderWidth: 2,
      borderColor: t.colors.border,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    boxDisabled: {
      opacity: 0.4,
      borderStyle: "dashed",
    },
    fill: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.accent,
    },
    tick: {
      color: t.colors.onAccent,
      fontSize: 15,
      fontFamily: brandFonts.h800,
      lineHeight: 17,
    },
  });
