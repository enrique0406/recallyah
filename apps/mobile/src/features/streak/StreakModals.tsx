import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ApiError } from "@recallyah/api-client";
import type { DataSnapshot } from "@recallyah/schemas";
import { create } from "zustand";
import { brandFonts } from "../../theme/fonts";
import { api } from "../../lib/api";
import { playFx } from "../../lib/sound";
import { useRewardedAds } from "../ads";
import { COINS_KEY } from "../coins/api";
import { SNAPSHOT_KEY } from "../habits/api";
import { todayKey } from "../habits/dates";
import { INVENTORY_KEY } from "../inventory/api";
import { FrozenFlameIcon } from "./FrozenFlameIcon";
import { CardModal } from "../../shell/CardModal";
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

function Usado({ c }: { c: Extract<StreakCheck, { tipo: "usado" }> }) {
  const { t } = useTranslation();
  useEffect(() => {
    playFx("protector-hielo");
    const id = setTimeout(() => playFx("protector-modal"), 450);
    return () => clearTimeout(id);
  }, []);
  return (
    <Shell>
      <View style={styles.glow}>
        <FrozenFlameIcon size={78} />
      </View>
      <Text style={styles.title}>{t("racha.usadoTitulo")}</Text>
      <Text style={styles.msg}>{t("racha.usadoMsg", { n: c.racha })}</Text>
      <View style={styles.pill}>
        <Text style={styles.pillTxt}>{c.quedan > 0 ? t("racha.quedan", { count: c.quedan }) : t("racha.quedanCero")}</Text>
      </View>
      <Pressable onPress={cerrar} style={({ pressed }) => [styles.btn, pressed && styles.btnDown]} accessibilityRole="button">
        <Text style={styles.btnTxt}>{t("racha.listo")}</Text>
      </Pressable>
    </Shell>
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
    <Shell>
      <View style={styles.glow}>
        <FrozenFlameIcon size={74} />
      </View>
      <Text style={styles.title}>{t("racha.riesgoTitulo")}</Text>
      <Text style={styles.msg}>{t("racha.riesgoMsg", { n: c.racha })}</Text>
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
      {c.video && ads.disponible ? <Text style={styles.note}>{t("racha.videoNota")}</Text> : null}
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
        <Text style={styles.dejar}>{t("racha.dejar")}</Text>
      </Pressable>
    </Shell>
  );
}

function Salvada({ n }: { n: number }) {
  const { t } = useTranslation();
  return (
    <Shell>
      <View style={styles.glow}>
        <FrozenFlameIcon size={78} />
      </View>
      <Text style={styles.title}>{t("racha.salvadaTitulo")}</Text>
      <Text style={styles.msg}>{t("racha.salvadaMsg", { n })}</Text>
      <Pressable onPress={cerrar} style={({ pressed }) => [styles.btn, pressed && styles.btnDown]} accessibilityRole="button">
        <Text style={styles.btnTxt}>{t("racha.listo")}</Text>
      </Pressable>
    </Shell>
  );
}

const INK = "#2B1D2E";
const styles = StyleSheet.create({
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
