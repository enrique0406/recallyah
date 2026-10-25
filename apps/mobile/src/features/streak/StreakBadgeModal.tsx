import { useEffect, useState } from "react";
import { Dimensions, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOut, ZoomIn } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import * as SecureStore from "expo-secure-store";
import { brandFonts } from "../../theme/fonts";
import { playFx } from "../../lib/sound";
import { useAuth } from "../../auth/AuthContext";
import { useConnStreak } from "../habits/useConnStreak";
import { todayKey } from "../habits/dates";
import { STREAK_BADGES, type StreakBadgeN } from "./StreakBadge";
import { StreakFlameBadge } from "./StreakFlameBadge";
import { CelebrationBackground } from "../celebration/CelebrationBackground";

// Al llegar a 10, 30, 50 o 100 días de racha: pantalla de celebración a todo
// color (estilo Duolingo, Oscar 17 oct): fondo con degradado y rayos,
// insignia con la llama, "¡Felicidades! Llegaste a cumplir N días de hábitos" y
// botón Continuar. Una sola vez por hito y por cuenta (se recuerda en el teléfono).
const key = (n: number) => `recallyah.insignia-${n}`;

export function StreakBadgeModal() {
  const { status, user } = useAuth();
  const streak = useConnStreak(todayKey());
  const [show, setShow] = useState<StreakBadgeN | null>(null);
  const { t } = useTranslation();

  useEffect(() => {
    if (status !== "authed" || !user) return;
    const hito = [...STREAK_BADGES].reverse().find((n) => streak >= n);
    if (!hito) return;
    let vivo = true;
    void (async () => {
      try {
        const k = `${key(hito)}-${user.id}`;
        if (await SecureStore.getItemAsync(k)) return;
        await SecureStore.setItemAsync(k, "1");
      } catch {
        return;
      }
      if (vivo) setTimeout(() => setShow(hito), 1500);
    })();
    return () => {
      vivo = false;
    };
  }, [streak, status, user]);

  useEffect(() => {
    if (!show) return;
    // Fanfarria de trompetas (Pixabay, la eligió Oscar 17 oct) + vibración. Sin confeti.
    const ids = [setTimeout(() => playFx("racha-fanfarria"), 350)];
    return () => ids.forEach(clearTimeout);
  }, [show]);

  if (!show) return null;
  return (
    <Animated.View style={styles.scrim} entering={FadeIn.duration(260)} exiting={FadeOut.duration(200)}>
      <CelebrationBackground />
      <View style={styles.fill}>
        {/* Diseño de Oscar: la llama arranca apagada y se enciende de abajo hacia arriba. */}
        <Animated.View entering={ZoomIn.springify().damping(12).mass(0.7)}>
          <StreakFlameBadge n={show} width={290} />
        </Animated.View>
        <Animated.Text entering={FadeInDown.delay(1100).springify().damping(13)} style={styles.title}>
          {t("racha.felicidadesTitulo")}
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(1500).springify().damping(14)} style={styles.sub}>
          {t("racha.felicidadesMsg", { n: show })}
        </Animated.Text>
      </View>
      <Animated.View entering={FadeInDown.delay(2100).duration(400)} style={styles.btnWrap}>
        <Pressable
          onPress={() => setShow(null)}
          style={({ pressed }) => [styles.btn, pressed && styles.btnDown]}
          accessibilityRole="button"
        >
          <Text style={styles.btnTxt}>{t("racha.continuar")}</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const { width: W, height: H } = Dimensions.get("window");

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: "#5C1A08", zIndex: 1002, elevation: 14 },
  fill: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, gap: 12, paddingBottom: 60 },
  title: { color: "#fff", fontFamily: brandFonts.h800, fontSize: 38, textAlign: "center", marginTop: 14, textShadowColor: "rgba(92,26,8,0.45)", textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 8 },
  sub: { color: "#FFF4E0", fontFamily: brandFonts.h700, fontSize: 21, lineHeight: 28, textAlign: "center", textShadowColor: "rgba(92,26,8,0.4)", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 },
  btnWrap: { position: "absolute", left: 24, right: 24, bottom: 44 },
  btn: { height: 56, borderRadius: 16, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", borderBottomWidth: 5, borderBottomColor: "#E7D2B8" },
  btnDown: { transform: [{ translateY: 3 }], borderBottomWidth: 2 },
  btnTxt: { color: "#C2410C", fontFamily: brandFonts.h800, fontSize: 18, letterSpacing: 0.6, textTransform: "uppercase" },
});
