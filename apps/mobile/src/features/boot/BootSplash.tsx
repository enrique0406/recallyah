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

// Una sola pantalla de inicio: el primer frame replica el splash NATIVO (crema +
// logo 180 centrado, mismo asset que app.json). Recién cuando esto ya cubre se
// baja el nativo. El logo no vuelve a entrar: si no, se veían dos logos.
// Después: palabra, respiración, bloom de salida. BootGate maneja los tiempos.
const EASE = Easing.bezier(0.4, 0, 0.2, 1); // salida (bloom)
const NATIVE_ICON = 180; // imageWidth del plugin expo-splash-screen en app.json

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
  /** La fuente de marca ya cargó. Antes de esto el texto se pinta con la del
   *  sistema; al volverse true remontamos la palabra para que se RE-MIDA con
   *  Bricolage (más ancha) y no quede clipada con el ancho de la fuente vieja. */
  fontsReady: boolean;
}) {
  const reduce = useReducedMotion();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const nativeHidden = useRef(false);

  const iconTop = (screenH - NATIVE_ICON) / 2;
  const iconLeft = (screenW - NATIVE_ICON) / 2;

  const iconScale = useSharedValue(1);
  const iconOpacity = useSharedValue(1);
  const breathe = useSharedValue(1);
  const wordOpacity = useSharedValue(reduce ? 1 : 0);
  const wordY = useSharedValue(reduce ? 0 : 8);
  const stageScale = useSharedValue(1);
  const rootOpacity = useSharedValue(1);

  const onPainted = () => {
    if (nativeHidden.current) return;
    nativeHidden.current = true;
    hideNativeSplash();
  };

  // Palabra y respiración (una vez). El logo ya está: no se reanima la entrada.
  useEffect(() => {
    bootMark("splash visible (ícono + título)");
    if (reduce) return;
    wordOpacity.value = withDelay(260, withTiming(1, { duration: 550 }));
    wordY.value = withDelay(260, withTiming(0, { duration: 550 }));
    breathe.value = withDelay(
      750,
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

  // Salida: bloom (zoom del stage) + fade del root; al terminar, onExited.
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
  const stageStyle = useAnimatedStyle(() => ({ transform: [{ scale: stageScale.value }] }));
  const iconStyle = useAnimatedStyle(() => ({
    opacity: iconOpacity.value,
    transform: [{ scale: iconScale.value * breathe.value }],
  }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: wordOpacity.value,
    transform: [{ translateY: wordY.value }],
  }));

  return (
    <Animated.View
      style={[styles.root, rootStyle]}
      pointerEvents={leaving ? "none" : "auto"}
      accessibilityLabel="Abriendo Recallyah"
      onLayout={onPainted}
    >
      <StatusBar style="dark" />
      <Animated.View style={[styles.stage, { width: screenW, height: screenH }, stageStyle]}>
        <Animated.View
          style={[
            styles.icon,
            { top: iconTop, left: iconLeft, width: NATIVE_ICON, height: NATIVE_ICON },
            iconStyle,
          ]}
        >
          <Image
            source={require("../../../assets/splash-icon.png")}
            style={styles.iconImg}
            resizeMode="contain"
          />
        </Animated.View>
        <Animated.Text
          // Remonta al cargar Bricolage: RN Android cachea el ancho medido con la
          // fuente del sistema (angosta) y clipa el último glifo al swapear a la de
          // marca (recallya→recallyah). Un key nuevo fuerza medir con la fuente real.
          key={fontsReady ? "brand" : "sys"}
          // Ancho = TODA la pantalla + textAlign center: la caja queda muchísimo más
          // ancha que la palabra, así la "h" (saliente derecho del ExtraBold) nunca
          // topa el borde. No dependemos del ancho intrínseco (que Android mide corto).
          style={[
            styles.word,
            { top: iconTop + NATIVE_ICON + 22, width: screenW },
            wordStyle,
          ]}
        >
          recall<Text style={styles.wordAccent}>yah</Text>
        </Animated.Text>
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
    zIndex: 100,
    elevation: 24,
  },
  stage: { width: "100%", height: "100%" },
  icon: { position: "absolute" },
  iconImg: { width: "100%", height: "100%" },
  word: {
    position: "absolute",
    fontFamily: brandFonts.h800,
    fontSize: 26,
    color: brand.tinta,
    textAlign: "center",
    paddingHorizontal: 24,
  },
  wordAccent: { color: brand.coral, fontFamily: brandFonts.h800 },
});
