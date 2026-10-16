import { useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { api } from "../../lib/api";
import { playFx } from "../../lib/sound";
import { CHESTS_KEY, type ChestRef } from "../chests/api";
import { showChests } from "../chests/ChestScreen";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const CHEST_IMG = require("../../../assets/cofre/cofre-cerrado.png");

// Desafíos de Hábitos (spec 3.3, catálogo de 30 aprobado por Oscar): 3 diarios que
// cambian cada día y 1 semanal que cambia el lunes. Barra de progreso; al
// cumplirlo se reclama un cofre común o morado (pantalla completa del cofre).

interface Desafio {
  id: string;
  periodo: "dia" | "semana";
  meta: number;
  progreso: number;
  completo: boolean;
  reclamado: boolean;
  premio: "comun" | "morado";
  vence: string;
}

export const DESAFIOS_KEY = ["desafios"] as const;

export function Desafios({ dark }: { dark: boolean }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const qc = useQueryClient();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { data } = useQuery({
    queryKey: DESAFIOS_KEY,
    queryFn: () => api.request<{ desafios: Desafio[] }>("/desafios"),
    refetchInterval: 60_000,
  });
  const [busy, setBusy] = useState<string | null>(null);

  const reclamar = async (d: Desafio) => {
    setBusy(d.id);
    try {
      const r = await api.request<{ chest: ChestRef }>(`/desafios/${d.id}/claim`, { method: "POST" });
      playFx("reto-gana");
      showChests([r.chest]);
      void qc.invalidateQueries({ queryKey: DESAFIOS_KEY });
      void qc.invalidateQueries({ queryKey: CHESTS_KEY });
    } catch {
      void qc.invalidateQueries({ queryKey: DESAFIOS_KEY });
    } finally {
      setBusy(null);
    }
  };

  if (!data) return <ActivityIndicator color={t.colors.accent} />;
  const diarios = data.desafios.filter((d) => d.periodo === "dia");
  const semanal = data.desafios.filter((d) => d.periodo === "semana");

  const card = (d: Desafio) => {
    const pct = Math.min(1, d.progreso / d.meta);
    return (
      <View key={d.id} style={[styles.card, d.completo && !d.reclamado && styles.cardDone]}>
        <View style={[styles.chest, { backgroundColor: d.premio === "morado" ? "#5B2BA8" : "#3B8FE0" }, d.premio === "morado" && styles.chestEpic]}>
          <Image source={CHEST_IMG} style={styles.chestImg} resizeMode="contain" />
        </View>
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={1}>
            {tr(`desafios.${d.id}.t`)}
          </Text>
          <Text style={styles.desc} numberOfLines={2}>
            {tr(`desafios.${d.id}.d`)}
          </Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${pct * 100}%` }]} />
          </View>
          <Text style={styles.count}>
            {d.progreso}/{d.meta}
          </Text>
        </View>
        {d.completo && !d.reclamado ? (
          <Pressable onPress={() => void reclamar(d)} disabled={busy === d.id} style={styles.claim} accessibilityRole="button">
            {busy === d.id ? <ActivityIndicator color="#2B1D2E" /> : <Text style={styles.claimTxt}>{tr("desafios.reclamar")}</Text>}
          </Pressable>
        ) : d.reclamado ? (
          <Text style={styles.done}>{tr("desafios.reclamado")}</Text>
        ) : null}
      </View>
    );
  };

  return (
    <View style={{ gap: 10 }}>
      <Text style={[styles.section, dark && { color: "rgba(255,255,255,0.85)" }]}>{tr("desafios.hoy")}</Text>
      {diarios.map(card)}
      <Text style={[styles.section, dark && { color: "rgba(255,255,255,0.85)" }]}>{tr("desafios.semana")}</Text>
      {semanal.map(card)}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    section: { fontFamily: brandFonts.h700, fontSize: 13, letterSpacing: 0.5, color: t.colors.textFaint, textTransform: "uppercase" },
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: t.colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      padding: 10,
    },
    cardDone: { borderColor: "#F2B705", borderWidth: 2 },
    chest: { width: 48, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    chestEpic: { borderWidth: 2, borderColor: "#FFD166" },
    chestImg: { width: 38, height: 38 },
    info: { flex: 1, gap: 2 },
    title: { fontFamily: brandFonts.h800, fontSize: 15, color: t.colors.text },
    desc: { fontFamily: brandFonts.body500, fontSize: 12, color: t.colors.textFaint },
    track: { height: 7, borderRadius: 4, backgroundColor: t.colors.border, overflow: "hidden", marginTop: 4 },
    fill: { height: "100%", borderRadius: 4, backgroundColor: "#F2B705" },
    count: { fontFamily: brandFonts.h700, fontSize: 11, color: t.colors.textSoft },
    claim: { backgroundColor: "#F2B705", borderRadius: 999, paddingVertical: 8, paddingHorizontal: 12, borderBottomWidth: 3, borderBottomColor: "#C99400" },
    claimTxt: { fontFamily: brandFonts.h800, fontSize: 12, color: "#2B1D2E" },
    done: { fontFamily: brandFonts.body600, fontSize: 12, color: "#2F8F5B" },
  });
