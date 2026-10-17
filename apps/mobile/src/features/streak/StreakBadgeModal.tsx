import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import * as SecureStore from "expo-secure-store";
import { brandFonts } from "../../theme/fonts";
import { playFx } from "../../lib/sound";
import { useAuth } from "../../auth/AuthContext";
import { useConnStreak } from "../habits/useConnStreak";
import { todayKey } from "../habits/dates";
import { STREAK_BADGES, type StreakBadgeN } from "./StreakBadge";
import { StreakFlameBadge } from "./StreakFlameBadge";

// Al llegar a 10, 30, 50 o 100 días de racha: insignia GRANDE centrada, sin
// tarjeta (estilo TikTok), "¡Desbloqueó 10 días en Recallyah!". Una sola vez por
// hito y por cuenta (se recuerda en el teléfono).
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
    // Sonido de fuego que va creciendo a la par de la llama (arranca ~0,6 s).
    if (!show) return;
    const id = setTimeout(() => playFx("racha-fuego"), 600);
    return () => clearTimeout(id);
  }, [show]);

  if (!show) return null;
  return (
    <Animated.View style={styles.scrim} entering={FadeIn.duration(220)} exiting={FadeOut.duration(180)}>
      <Pressable style={styles.fill} onPress={() => setShow(null)} accessibilityRole="button" accessibilityLabel={t("racha.tocarCerrar")}>
        {/* Diseño de Oscar: la llama arranca apagada y se enciende de abajo hacia arriba. */}
        <Animated.View entering={FadeIn.duration(250)}>
          <StreakFlameBadge n={show} width={300} />
        </Animated.View>
        <Animated.Text entering={FadeIn.delay(2700).duration(500)} style={styles.title}>
          {t("racha.insigniaTitulo", { n: show })}
        </Animated.Text>
        <Animated.Text entering={FadeIn.delay(3000).duration(500)} style={styles.sub}>
          {t("racha.insigniaSub")}
        </Animated.Text>
        <Text style={styles.hint}>{t("racha.tocarCerrar")}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(16,10,20,0.94)", zIndex: 1002, elevation: 14 },
  fill: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, gap: 14 },
  title: { color: "#fff", fontFamily: brandFonts.h800, fontSize: 28, textAlign: "center", marginTop: 12 },
  sub: { color: "rgba(255,255,255,0.85)", fontFamily: brandFonts.body600, fontSize: 16, textAlign: "center" },
  hint: { position: "absolute", bottom: 60, color: "rgba(255,255,255,0.6)", fontFamily: brandFonts.body500, fontSize: 13 },
});
