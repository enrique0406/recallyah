import { useEffect } from "react";
import { Image, StyleSheet, Text, useWindowDimensions } from "react-native";
import { StatusBar } from "expo-status-bar";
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

// Splash de arranque, portado del web (SplashScreen + keyframes de index.css):
// el logo entra (escala 0.84→1 + fade), respira (1↔1.035 en loop), la palabra
// "recall·yah" sube, y al estar lista la app hace un "bloom" (zoom 1.09 + fade)
// que revela la app detrás. Fondo crema de la marca (no blanco). Respeta
// reduce-motion. El montaje/tiempos los maneja BootGate; este componente pinta
// y reacciona a `leaving`.
const EASE = Easing.bezier(0.4, 0, 0.2, 1); // salida (bloom)
const EASE_IN = Easing.bezier(0.2, 0.8, 0.2, 1); // entrada del logo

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
  const { width: screenW } = useWindowDimensions();

  const iconScale = useSharedValue(reduce ? 1 : 0.84);
  const iconOpacity = useSharedValue(reduce ? 1 : 0);
  const breathe = useSharedValue(1);
  const wordOpacity = useSharedValue(reduce ? 1 : 0);
  const wordY = useSharedValue(reduce ? 0 : 8);
  const stageScale = useSharedValue(1);
  const rootOpacity = useSharedValue(1);

  // Entrada (una vez).
  useEffect(() => {
    bootMark("splash visible (ícono + título)");
    if (reduce) return;
    iconOpacity.value = withTiming(1, { duration: 620, easing: EASE_IN });
    iconScale.value = withTiming(1, { duration: 620, easing: EASE_IN });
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
    >
      <StatusBar style="dark" />
      <Animated.View style={[styles.stage, stageStyle]}>
        <Animated.View style={[styles.icon, iconStyle]}>
          <Image
            source={require("../../../assets/logo.png")}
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
          style={[styles.word, { width: screenW }, wordStyle]}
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
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
    elevation: 24,
  },
  stage: { alignItems: "center", gap: 22 },
  icon: { width: 128, height: 128 },
  iconImg: { width: "100%", height: "100%" },
  word: {
    fontFamily: brandFonts.h800,
    fontSize: 26,
    color: brand.tinta,
    // El `stage` (alignItems:"center") mide la palabra a su ancho intrínseco y en
    // Android clipa el último glifo de Bricolage (recallya→recallyah). textAlign
    // center + padding holgado le dan aire de sobra manteniéndola centrada.
    textAlign: "center",
    paddingHorizontal: 24,
  },
  wordAccent: { color: brand.coral, fontFamily: brandFonts.h800 },
});
