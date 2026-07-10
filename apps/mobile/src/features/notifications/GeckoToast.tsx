import { useEffect } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { brandFonts } from "../../theme/fonts";
import { MESSENGER_SPRITE } from "./messengers";
import type { GeckoMessenger } from "./types";

// Tarjeta compacta del gecko, calcada de `.gecko-toast` del web. Gecko de
// cuerpo entero a la izquierda y tinte de fondo del color del mensajero. En la
// variante `corner` el gecko cuelga del borde derecho con el cuerpo afuera.
//
// La tarjeta es SIEMPRE clara (es un sticker), como en el web: no sigue el
// tema oscuro de la app.

const ENTER_MS = 620;
const EXIT_MS = 400;

// cubic-bezier de las animaciones gt-in / gt-out del web.
const ENTER_EASING = Easing.bezier(0.18, 1.5, 0.4, 1);
const EXIT_EASING = Easing.bezier(0.5, -0.3, 0.7, 0.3);

// Tintes por mensajero (fondo + borde), literales del web.
const TINT: Record<GeckoMessenger, { bg: string; border: string }> = {
  yellow: { bg: "#fff8ea", border: "rgba(245,181,63,0.45)" },
  purple: { bg: "#f7f0fc", border: "rgba(155,89,208,0.40)" },
  green: { bg: "#f0faee", border: "rgba(88,194,74,0.40)" },
  blue: { bg: "#eff4fe", border: "rgba(83,134,241,0.40)" },
  pink: { bg: "#fef0f3", border: "rgba(239,90,120,0.40)" },
  general: { bg: "#eef9fe", border: "rgba(83,195,241,0.45)" },
};

// Color del chip por mensajero.
const TAG_TINT: Record<GeckoMessenger, { fg: string; bg: string }> = {
  yellow: { fg: "#9a6a12", bg: "rgba(245,181,63,0.20)" },
  purple: { fg: "#6b3a96", bg: "rgba(155,89,208,0.16)" },
  green: { fg: "#2e7d24", bg: "rgba(88,194,74,0.16)" },
  blue: { fg: "#2a4b9e", bg: "rgba(83,134,241,0.14)" },
  pink: { fg: "#a4274a", bg: "rgba(239,90,120,0.15)" },
  general: { fg: "#1d6e94", bg: "rgba(83,195,241,0.18)" },
};

const INK = "#2a1220";

export function GeckoToast({
  messenger,
  title,
  body,
  tag,
  corner = false,
  delay = 0,
  leaving = false,
  onDismiss,
}: {
  messenger: GeckoMessenger;
  title: string;
  body: string;
  tag?: string;
  corner?: boolean;
  /** stagger en segundos */
  delay?: number;
  leaving?: boolean;
  onDismiss?: () => void;
}) {
  const { width } = useWindowDimensions();
  // El sprite se escala con el viewport en vez de ir clavado a 52dp.
  const avatarW = Math.round(Math.min(52, width * 0.15));
  const avatarH = Math.round(avatarW * (64 / 52));
  const cornerW = Math.round(avatarW * (58 / 52));
  // En el web (`.gt-corner`) el gecko arranca en `left:100%` con `margin-left:-50px`
  // y mide 58px: sobresale solo 8px del borde de la tarjeta. Con más que eso se
  // sale de la pantalla y queda cortado.
  const cornerOverhang = Math.round(cornerW * (8 / 58));

  const enter = useSharedValue(0);
  const exit = useSharedValue(0);

  useEffect(() => {
    enter.value = withDelay(
      delay * 1000,
      withTiming(1, { duration: ENTER_MS, easing: ENTER_EASING }),
    );
  }, [delay, enter]);

  useEffect(() => {
    if (leaving) exit.value = withTiming(1, { duration: EXIT_MS, easing: EXIT_EASING });
  }, [leaving, exit]);

  const animated = useAnimatedStyle(() => {
    // El fade de entrada es más rápido que el resorte (como el keyframe: ya está
    // opaco al 55%), y el de salida lo apaga del todo.
    const opacity = Math.min(1, enter.value * 2.2) * (1 - exit.value);
    const translateY =
      interpolate(enter.value, [0, 1], [-28, 0]) + interpolate(exit.value, [0, 1], [0, -30]);
    const scale =
      interpolate(enter.value, [0, 1], [0.86, 1]) * interpolate(exit.value, [0, 1], [1, 0.8]);
    const rotate =
      interpolate(enter.value, [0, 1], [-2.5, 0]) + interpolate(exit.value, [0, 1], [0, -4]);
    return {
      opacity,
      transform: [{ translateY }, { scale }, { rotate: `${rotate}deg` }],
    };
  });

  const tint = TINT[messenger];
  const tagTint = TAG_TINT[messenger];
  const sprite = MESSENGER_SPRITE[messenger];

  return (
    <Animated.View style={[styles.wrap, animated]} pointerEvents={leaving ? "none" : "auto"}>
      <Pressable
        onPress={onDismiss}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${body}`}
        style={[
          styles.card,
          { backgroundColor: tint.bg, borderColor: tint.border },
          corner ? { paddingRight: cornerW, marginRight: 14 } : null,
        ]}
      >
        {corner ? (
          <View
            style={[styles.corner, { width: cornerW, right: -cornerOverhang, top: -16 }]}
            pointerEvents="none"
          >
            <Image source={sprite} style={{ width: cornerW, height: cornerW * 1.23 }} resizeMode="contain" />
          </View>
        ) : (
          <View style={[styles.char, { width: avatarW }]} pointerEvents="none">
            <Image
              source={sprite}
              style={{ width: avatarW, height: avatarH }}
              resizeMode="contain"
            />
          </View>
        )}

        <View style={styles.body}>
          {tag ? (
            <View style={[styles.tag, { backgroundColor: tagTint.bg }]}>
              <Text style={[styles.tagText, { color: tagTint.fg }]}>{tag}</Text>
            </View>
          ) : null}
          <View style={styles.top}>
            <Text style={styles.meta}>RECALLYAH</Text>
            <Text style={styles.meta}>AHORA</Text>
          </View>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.text}>{body}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", marginBottom: 12 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 18,
    borderWidth: 2,
    paddingVertical: 11,
    paddingHorizontal: 14,
    // `box-shadow: 0 5px 0 rgba(142,47,75,0.14)` del web: sombra dura, sin blur.
    shadowColor: "#8e2f4b",
    shadowOpacity: 0.14,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 0,
    elevation: 4,
  },
  char: { alignItems: "center", justifyContent: "flex-end", flexShrink: 0 },
  corner: { position: "absolute" },
  body: { flex: 1, minWidth: 0 },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 3,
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
  text: { fontFamily: brandFonts.body, fontSize: 13, lineHeight: 17, color: "rgba(42,18,32,0.72)" },
  tag: {
    alignSelf: "flex-start",
    borderRadius: 5,
    paddingVertical: 1,
    paddingHorizontal: 7,
    marginBottom: 6,
  },
  tagText: { fontFamily: brandFonts.body600, fontSize: 10, letterSpacing: 1 },
});
