import { useEffect, useRef } from "react";
import { Image, StyleSheet, Text, useWindowDimensions } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { brand } from "../../theme/theme";
import { brandFonts } from "../../theme/fonts";
import { bootMark } from "../../lib/boottrace";

// Un solo logo de arranque: el pequeño (logo.png + “recallyah”), centrado.
// El nativo ya no trae la R grande (splash-icon.png); esta vista es la única
// marca visible. BootGate maneja cuándo salir.
const EASE = Easing.bezier(0.4, 0, 0.2, 1);

function hideNativeSplash() {
  SplashScreen.setOptions({ duration: 0, fade: false });
  SplashScreen.hideAsync().catch(() => {});
}

export function BootSplash({
  leaving,
  onExited,
  fontsReady,
}: {
  leaving: boolean;
  onExited: () => void;
  fontsReady: boolean;
}) {
  const reduce = useReducedMotion();
  const { width: screenW } = useWindowDimensions();
  const nativeHidden = useRef(false);

  const breathe = useSharedValue(1);
  const stageScale = useSharedValue(1);
  const rootOpacity = useSharedValue(1);

  const onPainted = () => {
    if (nativeHidden.current) return;
    nativeHidden.current = true;
    hideNativeSplash();
  };

  useEffect(() => {
    bootMark("splash visible (ícono + título)");
    if (reduce) return;
    breathe.value = withDelay(
      400,
      withRepeat(
        withSequence(
          withTiming(1.035, { duration: 1700, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!leaving) return;
    const dur = reduce ? 160 : 500;
    if (!reduce) stageScale.value = withTiming(1.09, { duration: dur, easing: EASE });
    rootOpacity.value = withTiming(0, { duration: dur, easing: EASE }, (finished) => {
      if (finished) runOnJS(onExited)();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: rootOpacity.value }));
  const stageStyle = useAnimatedStyle(() => ({
    transform: [{ scale: stageScale.value * breathe.value }],
  }));

  return (
    <Animated.View
      style={[styles.root, rootStyle]}
      pointerEvents={leaving ? "none" : "auto"}
      accessibilityLabel="Abriendo Recallyah"
      onLayout={onPainted}
    >
      <StatusBar style="dark" />
      <Animated.View style={[styles.stage, stageStyle]}>
        <Image
          source={require("../../../assets/logo.png")}
          style={styles.icon}
          resizeMode="contain"
        />
        <Text
          key={fontsReady ? "brand" : "sys"}
          style={[styles.word, { width: screenW }]}
        >
          recall<Text style={styles.wordAccent}>yah</Text>
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: brand.crema,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
    elevation: 24,
  },
  stage: { alignItems: "center", gap: 16 },
  icon: { width: 72, height: 72 },
  word: {
    fontFamily: brandFonts.h800,
    fontSize: 26,
    color: brand.tinta,
    textAlign: "center",
    paddingHorizontal: 24,
  },
  wordAccent: { color: brand.coral, fontFamily: brandFonts.h800 },
});
