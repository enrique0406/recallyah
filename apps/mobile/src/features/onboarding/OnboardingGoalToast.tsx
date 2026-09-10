import { useEffect, useMemo } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import { brandFonts } from "../../theme/fonts";
import { useTheme, type Theme } from "../../theme/useTheme";
import { playCheck } from "../../lib/sound";
import { filaSoltada, filaTocada } from "../../shell/pagerGesture";
import { GoalProgressBar } from "./GoalProgressBar";
import type { GoalProgress } from "./progress";

const EXIT_MS = 400;
const SWIPE_OUT_MS = 220;
const SWIPE_DISTANCE = 90;
const SWIPE_VELOCITY = 700;
const ENTER_EASING = Easing.bezier(0.18, 1.5, 0.4, 1);
const EXIT_EASING = Easing.bezier(0.5, -0.3, 0.7, 0.3);

export function OnboardingGoalToast({
  progress,
  line,
  leaving,
  onDismiss,
}: {
  progress: GoalProgress;
  line: string;
  leaving: boolean;
  onDismiss: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { t: tr } = useTranslation();
  const { width } = useWindowDimensions();
  const enter = useSharedValue(0);
  const exit = useSharedValue(0);
  const swipeX = useSharedValue(0);
  const swipedOut = useSharedValue(0);

  useEffect(() => {
    enter.value = withTiming(1, { duration: 520, easing: ENTER_EASING });
    playCheck();
  }, [enter]);

  useEffect(() => {
    if (leaving) exit.value = withTiming(1, { duration: EXIT_MS, easing: EXIT_EASING });
  }, [leaving, exit]);

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .enabled(!leaving)
    .onBegin(() => {
      runOnJS(filaTocada)();
    })
    .onFinalize(() => {
      runOnJS(filaSoltada)();
      if (!swipedOut.value) swipeX.value = withTiming(0, { duration: 180 });
    })
    .onUpdate((e) => {
      swipeX.value = e.translationX;
    })
    .onEnd((e) => {
      const far = Math.abs(e.translationX) > SWIPE_DISTANCE;
      const fast = Math.abs(e.velocityX) > SWIPE_VELOCITY;
      if (!far && !fast) {
        swipeX.value = withTiming(0, { duration: 180 });
        return;
      }
      const dir = (e.translationX || e.velocityX) < 0 ? -1 : 1;
      swipedOut.value = 1;
      swipeX.value = withTiming(dir * width * 1.1, { duration: SWIPE_OUT_MS }, (done) => {
        if (done) runOnJS(onDismiss)();
      });
    });

  const tap = Gesture.Tap()
    .enabled(!leaving)
    .maxDuration(300)
    .onEnd((_e, success) => {
      if (success) runOnJS(onDismiss)();
    });

  const animated = useAnimatedStyle(() => {
    const enterOpacity = Math.min(1, enter.value * 2.2) * (1 - exit.value);
    const dragFade = swipedOut.value
      ? 1
      : interpolate(Math.abs(swipeX.value), [0, width * 0.5], [1, 0.35], "clamp");
    const outFade = swipedOut.value
      ? interpolate(Math.abs(swipeX.value), [0, width * 0.6], [1, 0], "clamp")
      : 1;
    const translateY =
      interpolate(enter.value, [0, 1], [-12, 0]) + interpolate(exit.value, [0, 1], [0, -10]);
    return {
      opacity: enterOpacity * dragFade * outFade,
      transform: [{ translateX: swipeX.value }, { translateY }],
    };
  });

  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <Animated.View style={[styles.wrap, animated]} pointerEvents={leaving ? "none" : "auto"}>
        <View
          accessible
          accessibilityRole="text"
          accessibilityLabel={`${line}. ${progress.daysDone} / ${progress.daysTotal}`}
          accessibilityHint={tr("assistant.notificaciones.hintAbrirDescartar")}
          style={styles.card}
        >
          <Text style={styles.line}>{line}</Text>
          <GoalProgressBar ratio={progress.ratio} arrived={progress.arrived} compact animate />
          <Text style={styles.days}>
            {tr("onboarding.progresoMeta.dias", {
              days: progress.daysDone,
              total: progress.daysTotal,
            })}
          </Text>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { width: "100%" },
    card: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.md,
      paddingVertical: 14,
      paddingHorizontal: t.spacing.lg,
      gap: t.spacing.sm,
      ...t.shadow.card,
    },
    line: {
      fontSize: t.fontSize.card,
      fontFamily: brandFonts.h700,
      lineHeight: 20,
      color: t.colors.text,
    },
    days: {
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.body600,
      color: t.colors.textSoft,
    },
  });
