import { useMemo, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Archive, Check, Undo2 } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../theme/useTheme";
import { brandFonts } from "../theme/fonts";
import { tapHaptic } from "../lib/haptics";
import { filaTocada, filaSoltada } from "./pagerGesture";

const THRESHOLD = 96;
const SPRING = { damping: 20, stiffness: 240, mass: 0.6 };

// Fila deslizable (SwipeRow del web): → palomear (verde "Listo"), ← pausar
// (ámbar "Pausar"). El gesto corre en el UI thread (worklets) para que sea
// fluido; activa solo en horizontal y cede al scroll vertical de la lista.
export function SwipeRow({
  children,
  onSwipeRight,
  onSwipeLeft,
  disabled,
  leftLabel,
}: {
  children: ReactNode;
  onSwipeRight: () => void;
  onSwipeLeft: () => void;
  disabled?: boolean;
  /** Texto al deslizar a la izquierda (por defecto "Pausar"). */
  leftLabel?: string;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const x = useSharedValue(0);

  const fireRight = () => {
    tapHaptic();
    onSwipeRight();
  };
  const fireLeft = () => {
    tapHaptic();
    onSwipeLeft();
  };

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .activeOffsetX([-14, 14]) // activa en horizontal
    .failOffsetY([-10, 10]) // si es vertical, gana el scroll de la lista
    // El evento SIEMPRE gana el gesto sobre el cambio de sección: apenas el dedo
    // toca la fila (antes de saber si es swipe o un simple tap) le avisamos al
    // PagerView que se quede quieto, para no perder la carrera de touch-slop
    // contra su gesto nativo. onFinalize corre siempre (fin, falla o cancela),
    // así el pager nunca queda trabado.
    .onBegin(() => {
      runOnJS(filaTocada)();
    })
    .onFinalize(() => {
      runOnJS(filaSoltada)();
    })
    .onUpdate((e) => {
      // Resistencia: cuesta un poco más pasado el umbral.
      const tx = e.translationX;
      x.value = Math.abs(tx) > THRESHOLD ? (tx > 0 ? THRESHOLD + (tx - THRESHOLD) * 0.4 : -THRESHOLD + (tx + THRESHOLD) * 0.4) : tx;
    })
    .onEnd((e) => {
      if (e.translationX > THRESHOLD) runOnJS(fireRight)();
      else if (e.translationX < -THRESHOLD) runOnJS(fireLeft)();
      x.value = withSpring(0, SPRING);
    });

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const doneStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [0, 64], [0, 1], Extrapolation.CLAMP),
  }));
  const pauseStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [-64, 0], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.bg, styles.doneBg, doneStyle]}>
        <Check size={20} color={t.colors.onAccent} />
        <Text style={styles.bgText}>{tr("common.listo")}</Text>
      </Animated.View>
      <Animated.View style={[styles.bg, styles.pauseBg, pauseStyle]}>
        <Text style={styles.bgText}>{leftLabel ?? tr("routines.item.pausar")}</Text>
        {leftLabel ? <Undo2 size={20} color={t.colors.onAccent} /> : <Archive size={20} color={t.colors.onAccent} />}
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={cardStyle}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { position: "relative" },
    bg: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      borderRadius: t.radius.md,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: t.spacing.xl,
      gap: t.spacing.sm,
    },
    doneBg: { backgroundColor: t.colors.done, justifyContent: "flex-start" },
    pauseBg: { backgroundColor: t.colors.streak, justifyContent: "flex-end" },
    bgText: { fontSize: t.fontSize.card, fontFamily: brandFonts.h700, color: t.colors.onAccent },
  });
