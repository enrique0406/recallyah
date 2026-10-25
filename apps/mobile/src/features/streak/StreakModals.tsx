import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ApiError } from "@recallyah/api-client";
import type { DataSnapshot } from "@recallyah/schemas";
import { create } from "zustand";
import { brandFonts } from "../../theme/fonts";
import { api } from "../../lib/api";
import { playFx, vibrar } from "../../lib/sound";
import { useRewardedAds } from "../ads";
import { COINS_KEY } from "../coins/api";
import { SNAPSHOT_KEY } from "../habits/api";
import { todayKey } from "../habits/dates";
import { INVENTORY_KEY } from "../inventory/api";
import { StreakFlameBadge } from "./StreakFlameBadge";
import { CardModal } from "../../shell/CardModal";
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { CelebrationBackground, GRIS, HIELO } from "../celebration/CelebrationBackground";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const GECKCOIN = require("../../../assets/coins/geckcoin.png");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const GCOIN = require("../../../assets/coins/gcoin.png");

// Modales de la racha (spec Parte 7 filas 4 y 5, Parte 11; decisiones de Oscar
// del 15 oct): "¡Protector usado!" (se gasta solo al entrar si ayer faltó) y
// "Su racha está en riesgo" (sin protector: 1 video por semana o pagar 150/75).
// Capa propia, NO <Modal> de RN: el video de AdMob no se presenta encima de uno.

export type StreakCheck =
  | { tipo: "usado"; dia: string; racha: number; quedan: number }
  | { tipo: "riesgo"; dia: string; racha: number; video: boolean; precio: { geckcoin: number; gcoin: number } }
  | null;

const useStreakModal = create<{ check: StreakCheck; salvada: number | null }>(() => ({ check: null, salvada: null }));

/** Lo llama AppDaySync con la respuesta de app-days/touch. */
export function showStreakCheck(check: StreakCheck): void {
  if (check) useStreakModal.setState({ check, salvada: null });
}

/** Muestra la pantalla de "racha salvada" (la usa la vista previa de QA). */
export function showStreakSaved(n: number): void {
  useStreakModal.setState({ check: null, salvada: n });
}

export function StreakModals() {
  const { check, salvada } = useStreakModal();
  if (salvada != null) return <Salvada n={salvada} />;
  if (!check) return null;
  return check.tipo === "usado" ? <Usado c={check} /> : <Riesgo c={check} />;
}

const cerrar = () => {
  playFx("modal-cierra");
  useStreakModal.setState({ check: null, salvada: null });
};

const Shell = CardModal;

// Protector usado (se gasta solo al entrar si ayer faltó): la llama detallada arranca
// GRIS y apagada y el hielo la cubre de abajo hacia arriba; el fondo pasa de gris a
// azul hielo. Una sola secuencia continua (Oscar, 17 oct).
function Usado({ c }: { c: Extract<StreakCheck, { tipo: "usado" }> }) {
  const { t } = useTranslation();
  const gris = useSharedValue(1);
  useEffect(() => {
    gris.value = withDelay(700, withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.cubic) }));
    const ids = [
      setTimeout(() => playFx("protector-hielo"), 700),
      setTimeout(() => playFx("protector-modal"), 2500),
    ];
    return () => ids.forEach(clearTimeout);
  }, [gris]);
  const grisStyle = useAnimatedStyle(() => ({ opacity: gris.value }));
  return (
    <Animated.View style={[styles.full, { backgroundColor: "#0D2B55" }]} entering={FadeIn.duration(260)} exiting={FadeOut.duration(200)}>
      <CelebrationBackground stops={HIELO} id="usado-hielo" />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, grisStyle]}>
        <CelebrationBackground stops={GRIS} id="usado-gris" />
      </Animated.View>
      <View style={styles.fullTop}>
        <StreakFlameBadge n={c.racha} mode="ice" width={300} />
        <Animated.Text entering={FadeInDown.delay(2500).springify().damping(13)} style={styles.fullTitle}>
          {t("racha.usadoTitulo")}
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(2800).springify().damping(14)} style={[styles.fullMsg, { color: "#E6F6FF" }]}>
          {t("racha.usadoMsg", { n: c.racha })}
        </Animated.Text>
        <Animated.View entering={FadeInDown.delay(3050).springify().damping(14)} style={styles.fullPill}>
          <Text style={styles.fullPillTxt}>{c.quedan > 0 ? t("racha.quedan", { count: c.quedan }) : t("racha.quedanCero")}</Text>
        </Animated.View>
      </View>
      <Animated.View entering={FadeInDown.delay(3300).duration(400)} style={styles.fullBottom}>
        <Pressable onPress={cerrar} style={({ pressed }) => [styles.fullBtn, { borderBottomColor: "#BFE0F5" }, pressed && styles.fullBtnDown]} accessibilityRole="button">
          <Text style={[styles.fullBtnTxt, { color: "#1F6FBF" }]}>{t("racha.listo")}</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

function Riesgo({ c }: { c: Extract<StreakCheck, { tipo: "riesgo" }> }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const ads = useRewardedAds();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => playFx("racha-pierde"), []);

  async function salvar(method: "video" | "geckcoin" | "gcoin") {
    setBusy(method);
    setError(null);
    try {
      if (method === "video") {
        const r = await ads.ver();
        if (!r.earned) {
          if (r.error) setError(t("racha.errorVideo"));
          return;
        }
      }
      const res = await api.request<{ streakSaves: string[] }>("/streak/save", {
        method: "POST",
        body: { method, today: todayKey() },
      });
      qc.setQueryData<DataSnapshot>(SNAPSHOT_KEY, (prev) => (prev ? { ...prev, streakSaves: res.streakSaves } : prev));
      void qc.invalidateQueries({ queryKey: COINS_KEY });
      void qc.invalidateQueries({ queryKey: INVENTORY_KEY });
      playFx("racha-recupera");
      useStreakModal.setState({ check: null, salvada: c.racha + 2 });
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 409
          ? method === "video"
            ? t("racha.errorVideo")
            : t("inventario.sinSaldo")
          : t("common.errorReintentar"),
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <Animated.View style={styles.full} entering={FadeIn.duration(260)} exiting={FadeOut.duration(200)}>
      <CelebrationBackground stops={GRIS} id="racha-riesgo-bg" />
      <View style={styles.fullTop}>
        <StreakFlameBadge n={c.racha} mode="dead" width={300} />
        <Text style={styles.fullTitle}>{t("racha.riesgoTitulo")}</Text>
        <Text style={styles.fullMsg}>{t("racha.riesgoMsg", { n: c.racha })}</Text>
      </View>
      <View style={styles.fullBottom}>
      {c.video && ads.disponible ? (
        <Pressable
          onPress={() => void salvar("video")}
          disabled={!!busy}
          style={({ pressed }) => [styles.btn, pressed && styles.btnDown]}
          accessibilityRole="button"
        >
          {busy === "video" ? <ActivityIndicator color="#2B1D2E" /> : <Text style={styles.btnTxt}>▶  {t("racha.verVideo")}</Text>}
        </Pressable>
      ) : null}
      {c.video && ads.disponible ? <Text style={[styles.note, styles.noteDark]}>{t("racha.videoNota")}</Text> : null}
      <View style={styles.payRow}>
        {(["geckcoin", "gcoin"] as const).map((cur) => (
          <Pressable
            key={cur}
            onPress={() => void salvar(cur)}
            disabled={!!busy}
            style={({ pressed }) => [styles.pay, cur === "gcoin" && styles.payGold, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
            accessibilityLabel={t("racha.pagar", { precio: `${c.precio[cur]} ${t(`inventario.${cur}`)}` })}
          >
            {busy === cur ? (
              <ActivityIndicator color="#2B1D2E" />
            ) : (
              <>
                <Text style={styles.payTxt}>{t("racha.pagar", { precio: c.precio[cur] })}</Text>
                <Image source={cur === "gcoin" ? GCOIN : GECKCOIN} style={styles.coin} />
              </>
            )}
          </Pressable>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable onPress={cerrar} disabled={!!busy} hitSlop={8} accessibilityRole="button">
        <Text style={[styles.dejar, styles.dejarDark]}>{t("racha.dejar")}</Text>
      </Pressable>
    </View>
    </Animated.View>
  );
}

// Racha salvada (pagó o vio el video): la llama gris SE AVIVA — la misma llama detallada
// de las insignias, que arranca apagada y se enciende de abajo hacia arriba (Oscar, 17 oct).
function Salvada({ n }: { n: number }) {
  const { t } = useTranslation();
  useEffect(() => {
    // Fuerte justo cuando prende la llama (~2,5 s).
    const id = setTimeout(() => vibrar("racha-fuego"), 2500);
    return () => clearTimeout(id);
  }, []);
  return (
    <Animated.View style={[styles.full, { backgroundColor: "#5C1A08" }]} entering={FadeIn.duration(260)} exiting={FadeOut.duration(200)}>
      <CelebrationBackground />
      <View style={styles.fullTop}>
        <StreakFlameBadge n={n} width={300} />
        <Animated.Text entering={FadeInDown.delay(2500).springify().damping(13)} style={styles.fullTitle}>
          {t("racha.salvadaTitulo")}
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(2800).springify().damping(14)} style={[styles.fullMsg, { color: "#FFF4E0" }]}>
          {t("racha.salvadaMsg", { n })}
        </Animated.Text>
      </View>
      <Animated.View entering={FadeInDown.delay(3200).duration(400)} style={styles.fullBottom}>
        <Pressable onPress={cerrar} style={({ pressed }) => [styles.fullBtn, pressed && styles.fullBtnDown]} accessibilityRole="button">
          <Text style={styles.fullBtnTxt}>{t("racha.listo")}</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const INK = "#2B1D2E";
const styles = StyleSheet.create({
  // Racha en riesgo: pantalla completa, llama gris grande (Oscar, 17 oct).
  full: { ...StyleSheet.absoluteFill, backgroundColor: "#101116", zIndex: 1000, elevation: 12 },
  fullTop: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, gap: 10, paddingTop: 40 },
  fullTitle: { color: "#fff", fontFamily: brandFonts.h800, fontSize: 30, textAlign: "center", marginTop: 8, textShadowColor: "rgba(0,0,0,0.4)", textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 8 },
  fullMsg: { color: "#D9DBE3", fontFamily: brandFonts.h700, fontSize: 18, lineHeight: 25, textAlign: "center" },
  fullBottom: { paddingHorizontal: 24, paddingBottom: 72, gap: 10, alignItems: "center" },
  fullBtn: { alignSelf: "stretch", height: 56, borderRadius: 16, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", borderBottomWidth: 5, borderBottomColor: "#E7D2B8" },
  fullBtnDown: { transform: [{ translateY: 3 }], borderBottomWidth: 2 },
  fullBtnTxt: { color: "#C2410C", fontFamily: brandFonts.h800, fontSize: 18, letterSpacing: 0.6, textTransform: "uppercase" },
  fullPill: { backgroundColor: "rgba(255,255,255,0.22)", borderRadius: 999, paddingVertical: 8, paddingHorizontal: 18, marginTop: 6 },
  fullPillTxt: { color: "#fff", fontFamily: brandFonts.h800, fontSize: 15 },
  noteDark: { color: "#B7BAC6" },
  dejarDark: { color: "#C9CCD8" },
  glow: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: "rgba(143,211,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontFamily: brandFonts.h800, fontSize: 19, color: INK, textAlign: "center" },
  msg: { fontFamily: brandFonts.body500, fontSize: 15, color: "#5B4E5E", textAlign: "center" },
  pill: { backgroundColor: "#DDF0FF", borderRadius: 999, paddingVertical: 6, paddingHorizontal: 14 },
  pillTxt: { fontFamily: brandFonts.h700, fontSize: 14, color: "#1A8FE0" },
  btn: {
    alignSelf: "stretch",
    alignItems: "center",
    backgroundColor: "#F2B705",
    borderRadius: 999,
    paddingVertical: 11,
    marginTop: 4,
    borderBottomWidth: 4,
    borderBottomColor: "#C99400",
  },
  btnDown: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
  btnTxt: { fontFamily: brandFonts.h800, fontSize: 15, color: INK },
  note: { fontFamily: brandFonts.body500, fontSize: 12, color: "#8A7E8C" },
  payRow: { flexDirection: "row", gap: 10, alignSelf: "stretch" },
  pay: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: "#D9CBB2",
    backgroundColor: "#fff",
  },
  payGold: { borderColor: "#F2C35B", backgroundColor: "#FFF4D6" },
  payTxt: { fontFamily: brandFonts.h700, fontSize: 15, color: INK },
  coin: { width: 20, height: 20 },
  error: { fontFamily: brandFonts.body600, fontSize: 13, color: "#C0392B", textAlign: "center" },
  dejar: { fontFamily: brandFonts.body600, fontSize: 14, color: "#8A7E8C", textDecorationLine: "underline", marginTop: 4 },
});
