import { useEffect } from "react";
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useTranslation } from "react-i18next";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { brand } from "../theme/theme";
import { brandFonts } from "../theme/fonts";

// Pantalla de bienvenida (Oscar, 27 oct, 8ª vuelta: "se ve desordenado, no me
// gustan las líneas — otra forma de que se note el círculo, escalable y
// funcional"). Las 5 órbitas diagonales cruzadas (ícono de átomo) + las
// pistas dibujadas quedaron muy cargadas. Ahora son DOS anillos CONCÉNTRICOS
// de círculos reales (no elipses, nada de líneas ni diagonales): uno chico
// adentro con 2 íconos, uno grande afuera con 3, cada uno girando a su
// velocidad y en su sentido — ordenado, y las dos capas leen como "sistema
// escalable" (como un diagrama de producto, no un revoltijo).

/* eslint-disable @typescript-eslint/no-require-imports */
const INNER: ImageSourcePropType[] = [
  require("../../assets/tabs/rutinas.png"),
  require("../../assets/tabs/habitos.png"),
];
const OUTER: ImageSourcePropType[] = [
  require("../../assets/tabs/notas.png"),
  require("../../assets/tabs/ligas.png"),
  require("../../assets/tabs/ajustes.png"),
];
/* eslint-enable @typescript-eslint/no-require-imports */

const ORBIT_SIZE = 280;
const INNER_R = 78;
const OUTER_R = 134;
const MOON_SIZE = 42;
const LOGO_SIZE = 104;

export function WelcomeScreen() {
  const { t: tr } = useTranslation();
  const router = useRouter();
  const innerAngle = useSharedValue(0);
  const outerAngle = useSharedValue(0);

  useEffect(() => {
    innerAngle.value = withRepeat(withTiming(360, { duration: 16000, easing: Easing.linear }), -1);
    outerAngle.value = withRepeat(withTiming(-360, { duration: 32000, easing: Easing.linear }), -1);
  }, [innerAngle, outerAngle]);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <View style={styles.body}>
        <Text style={styles.title} adjustsFontSizeToFit numberOfLines={2}>
          {tr("auth.bienvenida.titulo")}
        </Text>
        <Text style={styles.subtitle}>{tr("auth.bienvenida.subtitulo")}</Text>

        <View style={styles.orbitWrap}>
          <Image source={require("../../assets/logo.png")} style={styles.logo} resizeMode="contain" accessibilityLabel="Recallyah" />
          <View style={styles.ring} pointerEvents="none">
            {INNER.map((src, i) => (
              <Moon key={`in-${i}`} src={src} index={i} count={INNER.length} radius={INNER_R} angle={innerAngle} />
            ))}
            {OUTER.map((src, i) => (
              <Moon key={`out-${i}`} src={src} index={i} count={OUTER.length} radius={OUTER_R} angle={outerAngle} />
            ))}
          </View>
        </View>

        <View style={styles.buttons}>
          <Pressable
            onPress={() => router.push("/login")}
            style={({ pressed }) => [styles.primary, pressed && styles.primaryPressed]}
            accessibilityRole="button"
          >
            <Text style={styles.primaryTxt}>{tr("auth.iniciarSesion")}</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/register")}
            style={({ pressed }) => [styles.secondary, pressed && styles.secondaryPressed]}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryTxt}>{tr("auth.crearCuentaCorta")}</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

// Una "luna": círculo real de radio fijo (mismo `radius` para todas las de su
// anillo), repartidas en partes iguales y girando todas juntas con `angle`.
function Moon({
  src,
  index,
  count,
  radius,
  angle,
}: {
  src: ImageSourcePropType;
  index: number;
  count: number;
  radius: number;
  angle: SharedValue<number>;
}) {
  const phase = (index / count) * 2 * Math.PI;
  const style = useAnimatedStyle(() => {
    const rad = (angle.value * Math.PI) / 180 + phase;
    return {
      transform: [{ translateX: radius * Math.cos(rad) }, { translateY: radius * Math.sin(rad) }],
    };
  });
  return (
    <Animated.View style={[styles.moonSlot, style]}>
      <View style={styles.moon}>
        <Image source={src} style={styles.moonImg} resizeMode="contain" />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: brand.crema },
  body: { flex: 1, alignItems: "center", justifyContent: "space-between", paddingHorizontal: 24, paddingVertical: 32 },
  title: { marginTop: 12, fontSize: 34, fontFamily: brandFonts.h800, letterSpacing: -0.7, lineHeight: 40, color: brand.tinta, textAlign: "center" },
  subtitle: { marginTop: 10, fontSize: 16, fontFamily: brandFonts.h800, letterSpacing: 2, textTransform: "uppercase", color: brand.coralDeep, textAlign: "center" },

  orbitWrap: { width: ORBIT_SIZE, height: ORBIT_SIZE, alignItems: "center", justifyContent: "center" },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
  ring: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  moonSlot: {
    position: "absolute",
    width: MOON_SIZE,
    height: MOON_SIZE,
    left: ORBIT_SIZE / 2 - MOON_SIZE / 2,
    top: ORBIT_SIZE / 2 - MOON_SIZE / 2,
  },
  moon: {
    width: MOON_SIZE,
    height: MOON_SIZE,
    borderRadius: MOON_SIZE / 2,
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: "rgba(42,18,32,0.08)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#2A1220",
    shadowOpacity: 0.07,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  moonImg: { width: 24, height: 24 },

  buttons: { width: "100%", maxWidth: 360, gap: 12 },
  primary: {
    height: 52,
    borderRadius: 14,
    backgroundColor: brand.dorado,
    borderBottomWidth: 4,
    borderBottomColor: brand.doradoDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
  primaryTxt: { fontSize: 17, fontFamily: brandFonts.h800, color: brand.tinta },
  secondary: {
    height: 52,
    borderRadius: 14,
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: brand.tintaBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryPressed: { opacity: 0.7 },
  secondaryTxt: { fontSize: 16, fontFamily: brandFonts.h700, color: brand.tinta },
});
