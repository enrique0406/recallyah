import { useEffect } from "react";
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
import { filaSoltada, filaTocada } from "../../shell/pagerGesture";
import { GoalProgressBar } from "./GoalProgressBar";
import type { GoalProgress } from "./progress";

const EXIT_MS = 400;
const SWIPE_OUT_MS = 220;
const SWIPE_DISTANCE = 90;
const SWIPE_VELOCITY = 700;
const ENTER_EASING = Easing.bezier(0.18, 1.5, 0.4, 1);
const EXIT_EASING = Easing.bezier(0.5, -0.3, 0.7, 0.3);
const INK = "#2a1220";

export function OnboardingGoalToast({
  progress,
  title,
  body,
  leaving,
  onDismiss,
}: {
  progress: GoalProgress;
  title: string;
  body: string;
  leaving: boolean;
  onDismiss: () => void;
}) {
  const { t: tr } = useTranslation();
  const { width } = useWindowDimensions();
  const enter = useSharedValue(0);
  const exit = useSharedValue(0);
  const swipeX = useSharedValue(0);
  const swipedOut = useSharedValue(0);

  useEffect(() => {
    enter.value = withTiming(1, { duration: 620, easing: ENTER_EASING });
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
      interpolate(enter.value, [0, 1], [-20, 0]) + interpolate(exit.value, [0, 1], [0, -16]);
    const scale =
      interpolate(enter.value, [0, 1], [0.92, 1]) * interpolate(exit.value, [0, 1], [1, 0.92]);
    const rotate =
      interpolate(enter.value, [0, 1], [-1.6, 0]) +
      interpolate(exit.value, [0, 1], [0, -2]) +
      interpolate(swipeX.value, [-width, width], [-5, 5], "clamp");
    return {
      opacity: enterOpacity * dragFade * outFade,
      transform: [
        { translateX: swipeX.value },
        { translateY },
        { scale },
        { rotate: `${rotate}deg` },
      ],
    };
  });

  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <Animated.View style={[styles.wrap, animated]} pointerEvents={leaving ? "none" : "auto"}>
        <View
          accessible
          accessibilityRole="text"
          accessibilityLabel={`${title}. ${body}`}
          accessibilityHint={tr("assistant.notificaciones.hintAbrirDescartar")}
          style={styles.card}
        >
          <View style={styles.top}>
            <Text style={styles.tag}>{tr("onboarding.progresoMeta.tag")}</Text>
            <Text style={styles.meta}>{tr("assistant.notificaciones.ahora").toUpperCase()}</Text>
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          <View style={styles.bar}>
            <GoalProgressBar ratio={progress.ratio} arrived={progress.arrived} compact tone="sticker" />
          </View>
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

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(88,194,74,0.36)",
    borderBottomWidth: 3,
    borderBottomColor: "rgba(61,154,52,0.45)",
    backgroundColor: "#f0faee",
    paddingVertical: 12,
    paddingHorizontal: 14,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 2,
  },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  tag: {
    fontFamily: brandFonts.body600,
    fontSize: 10,
    letterSpacing: 1,
    color: "#2e7d24",
    backgroundColor: "rgba(88,194,74,0.16)",
    overflow: "hidden",
    borderRadius: 5,
    paddingVertical: 1,
    paddingHorizontal: 7,
  },
  meta: {
    fontFamily: brandFonts.body600,
    fontSize: 9,
    letterSpacing: 0.9,
    color: "rgba(42,18,32,0.42)",
  },
  title: {
    fontFamily: brandFonts.h700,
    fontSize: 15,
    letterSpacing: -0.2,
    color: INK,
    marginBottom: 2,
  },
  body: {
    fontFamily: brandFonts.body,
    fontSize: 13,
    lineHeight: 17,
    color: "rgba(42,18,32,0.72)",
    marginBottom: 10,
  },
  bar: { marginBottom: 6 },
  days: {
    fontFamily: brandFonts.body600,
    fontSize: 11,
    color: "rgba(42,18,32,0.55)",
  },
});
