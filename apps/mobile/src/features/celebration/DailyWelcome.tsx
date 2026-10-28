import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import * as SecureStore from "expo-secure-store";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/AuthContext";
import { brandFonts } from "../../theme/fonts";
import { playFx } from "../../lib/sound";
import { todayKey } from "../habits/dates";
import { useConnStreak } from "../habits/useConnStreak";
import { STREAK_BADGES } from "../streak/StreakBadge";
import { CelebrationBackground, CORAL, PURPURA } from "./CelebrationBackground";

// Bienvenida diaria (Oscar, 17 oct): la primera vez que se abre Recallyah cada día
// aparece un gecko —Coral (la roja) o Rocko (el morado musculoso), al azar— con
// fondo, el NÚMERO de la racha en grande (como Duolingo) y un mensaje
// que da ganas de empezar. Una vez al día. Si hoy toca una insignia de racha
// (10, 30, 50, 100), esa pantalla manda y la bienvenida se salta.
// Sonido: la fanfarria de trompetas (racha-fanfarria). Sin confeti.
/* eslint-disable @typescript-eslint/no-require-imports */
const CHARS = {
  coral: { img: require("../../../assets/motivational/lagarto4.png"), stops: CORAL, dark: "#4A0E22", ink: "#B8284A", lip: "#F0C9D2", soft: "#FFE9EE" },
  rocko: { img: require("../../../assets/motivational/lagarto5.png"), stops: PURPURA, dark: "#25103F", ink: "#5E2A94", lip: "#DCC8F0", soft: "#F1E6FF" },
} as const;
/* eslint-enable @typescript-eslint/no-require-imports */
type CharId = keyof typeof CHARS;

const key = (uid: string, day: string) => `recallyah.bienvenida-${uid}-${day}`;
const daysOfYear = () => Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86_400_000);
const randomChar = (): CharId => (Math.random() < 0.5 ? "coral" : "rocko");

// Hitos de racha en los que SÍ saludamos (Oscar, 26 oct): antes la bienvenida
// salía TODOS los días y cansaba. Ahora solo en estos días exactos de racha.
// Los de 10/30/50/100 los celebra la insignia grande (StreakBadgeModal) y la
// bienvenida les cede el paso (abajo), así que acá cubre el resto (ej.: 365).
const WELCOME_MILESTONES = [3, 10, 30, 50, 100, 365] as const;

export function DailyWelcome() {
  const { status, user } = useAuth();
  const { t } = useTranslation();
  const day = todayKey();
  const streak = useConnStreak(day);
  const [who, setWho] = useState<CharId | null>(null);

  useEffect(() => {
    if (status !== "authed" || !user) return;
    if (!(WELCOME_MILESTONES as readonly number[]).includes(streak)) return; // fuera de un hito: no saludamos
    if ((STREAK_BADGES as readonly number[]).includes(streak)) return; // en 10/30/50/100 manda la insignia
    let vivo = true;
    void (async () => {
      try {
        const k = key(user.id, day);
        if (await SecureStore.getItemAsync(k)) return;
        await SecureStore.setItemAsync(k, "1");
      } catch {
        return;
      }
      if (vivo) setTimeout(() => setWho(randomChar()), 900);
    })();
    return () => {
      vivo = false;
    };
  }, [status, user, day, streak]);

  useEffect(() => {
    if (!who) return;
    // Fanfarria de trompetas + vibración cuando entra el número. Sin confeti.
    const ids = [setTimeout(() => playFx("racha-fanfarria"), 400)];
    return () => ids.forEach(clearTimeout);
  }, [who]);

  // El gecko respira: sube y baja un poco y se inclina, como si flexionara.
  const bob = useSharedValue(0);
  useEffect(() => {
    bob.value = withRepeat(withSequence(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 900, easing: Easing.inOut(Easing.quad) })), -1, false);
  }, [bob]);
  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -8 * bob.value }, { rotate: `${-3 + bob.value * 6}deg` }, { scale: 1 + bob.value * 0.03 }] }));

  if (!who) return null;
  const c = CHARS[who];
  const n = Math.max(streak, 1);
  const title = t(`racha.bienvenidaT${(daysOfYear() % 4) + 1}`);

  return (
    <Animated.View style={[styles.scrim, { backgroundColor: c.dark }]} entering={FadeIn.duration(240)} exiting={FadeOut.duration(200)}>
      <CelebrationBackground stops={c.stops} id={`bienvenida-${who}`} />
      <View style={styles.fill}>
        <Animated.View entering={ZoomIn.springify().damping(10).mass(0.8)}>
          {/* Círculo de luz: recorta el borde plano del sprite (viene cortado abajo). */}
          <View style={styles.stage}>
            <Animated.View style={bobStyle}>
              <Image source={c.img} style={styles.char} resizeMode="contain" />
            </Animated.View>
          </View>
        </Animated.View>

        {/* El número, grande, como en Duolingo. */}
        <Animated.Text entering={ZoomIn.delay(450).springify().damping(8).mass(0.7)} style={styles.big} allowFontScaling={false}>
          {n}
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(750).springify().damping(14)} style={[styles.label, { color: c.soft }]}>
          {streak >= 2 ? t("racha.bienvenidaDias") : t("racha.bienvenidaDia")}
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(1000).springify().damping(14)} style={styles.title}>
          {title}
        </Animated.Text>
      </View>
      <Animated.View entering={FadeInDown.delay(1300).duration(400)} style={styles.btnWrap}>
        <Pressable onPress={() => setWho(null)} style={({ pressed }) => [styles.btn, { borderBottomColor: c.lip }, pressed && styles.btnDown]} accessibilityRole="button">
          <Text style={[styles.btnTxt, { color: c.ink }]}>{t("racha.bienvenidaVamos")}</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const shadow = { textShadowColor: "rgba(0,0,0,0.28)", textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 10 } as const;

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, zIndex: 1003, elevation: 15 },
  fill: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, paddingBottom: 90 },
  stage: { width: 230, height: 230, borderRadius: 115, overflow: "hidden", alignItems: "center", justifyContent: "flex-end", backgroundColor: "rgba(255,255,255,0.24)", borderWidth: 4, borderColor: "rgba(255,255,255,0.55)" },
  char: { width: 240, height: 240, marginBottom: -28 },
  big: { color: "#fff", fontFamily: brandFonts.h800, fontSize: 132, lineHeight: 148, marginTop: 6, textAlign: "center", ...shadow },
  label: { fontFamily: brandFonts.h800, fontSize: 22, letterSpacing: 0.4, textAlign: "center", marginTop: -8, ...shadow },
  title: { color: "#fff", fontFamily: brandFonts.h700, fontSize: 22, lineHeight: 28, textAlign: "center", marginTop: 16, ...shadow },
  btnWrap: { position: "absolute", left: 24, right: 24, bottom: 44 },
  btn: { height: 56, borderRadius: 16, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", borderBottomWidth: 5 },
  btnDown: { transform: [{ translateY: 3 }], borderBottomWidth: 2 },
  btnTxt: { fontFamily: brandFonts.h800, fontSize: 18, letterSpacing: 0.6, textTransform: "uppercase" },
});
