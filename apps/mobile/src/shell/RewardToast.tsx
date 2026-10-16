import { useEffect } from "react";
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import Animated, { FadeInUp, FadeOutUp, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { useTheme } from "../theme/useTheme";
import { brandFonts } from "../theme/fonts";
import { fetchSnapshot, SNAPSHOT_KEY } from "../features/habits/api";
import { geckoFrames } from "../features/habits/petFrames";
import { HEAD_FRAMES } from "../features/habits/headFrames";
import { playFx } from "../lib/sound";
import { geckoPhase, phaseProgress, withinGeckoPoints } from "../domain/pet";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const geckcoinImg = require("../../assets/coins/geckcoin.png");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const chestImg = require("../../assets/cofre/cofre-cerrado.png");

// Mini notificaciones de premio (spec Parte 7, fila 1 + decisiones de Oscar del
// 15 oct): arriba, se cierran solas. "+N XP" con el personaje y la barra hacia
// la próxima fase; "+N" con la moneda cuando entra al monedero; el cofre con la
// barra de rutinas hacia el próximo. Se encolan si llegan juntas.
// Va DENTRO del QueryClientProvider (lee el snapshot).
type Reward = {
  id: number;
  xp?: number;
  /** Puntos del personaje YA sumado el XP (para la barra). */
  puntos?: number;
  coins?: number;
  chest?: { hechas: number; porCofre: number };
};
const useRewards = create<{ queue: Reward[]; n: number }>(() => ({ queue: [], n: 0 }));

export function showReward(r: Omit<Reward, "id">): void {
  if (!r.xp && !r.coins && !r.chest) return;
  useRewards.setState((s) => ({ queue: [...s.queue, { ...r, id: s.n + 1 }], n: s.n + 1 }));
}

export function RewardToast() {
  const queue = useRewards((s) => s.queue);
  const current = queue[0];
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { data } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const pet = data?.pet;
  const head = pet?.tipo ? HEAD_FRAMES[pet.tipo] : undefined;
  const frame = head ? undefined : pet?.tipo ? geckoFrames(pet.tipo, geckoPhase(withinGeckoPoints(pet.puntos ?? 0)) || 1, "idle", "light")[0] : undefined;

  useEffect(() => {
    if (!current) return;
    // +XP con su sonido; las monedas ya suenan con su chorro (playCoinBurst).
    if (current.xp || current.chest) playFx("xp");
    const id = setTimeout(() => useRewards.setState((s) => ({ queue: s.queue.slice(1) })), current.chest || current.puntos != null ? 2200 : 1800);
    return () => clearTimeout(id);
  }, [current]);

  if (!current) return null;

  // Barra: de "antes" a "después" (XP: dentro de la fase; cofre: rutinas del ciclo).
  let bar: { from: number; to: number; color: string } | null = null;
  if (current.puntos != null && current.xp) {
    const after = withinGeckoPoints(current.puntos);
    const before = Math.max(0, after - current.xp);
    // Si cambió de fase, la barra arranca vacía.
    const from = geckoPhase(before) === geckoPhase(after) ? phaseProgress(before) : 0;
    bar = { from, to: phaseProgress(after), color: "#7BC86C" };
  } else if (current.chest) {
    const { hechas, porCofre } = current.chest;
    bar = { from: Math.max(0, hechas - 1) / porCofre, to: hechas / porCofre, color: "#FFB020" };
  }

  return (
    <Animated.View
      key={current.id}
      entering={FadeInUp.duration(200)}
      exiting={FadeOutUp.duration(200)}
      pointerEvents="none"
      style={[
        styles.wrap,
        { top: insets.top + 8, backgroundColor: t.colors.surface, borderColor: t.colors.border, borderBottomColor: t.colors.cardLip },
      ]}
    >
      <View style={styles.line}>
        {current.xp ? (
          <View style={styles.row}>
            {head ? <Head frames={head} /> : frame ? <Image source={frame} style={styles.gecko} resizeMode="contain" /> : null}
            <Text style={[styles.xp, { color: t.colors.text }]}>+{current.xp} XP</Text>
          </View>
        ) : null}
        {current.coins ? (
          <View style={styles.row}>
            <Image source={geckcoinImg} style={styles.coin} />
            <Text style={[styles.xp, { color: t.colors.text }]}>+{current.coins}</Text>
          </View>
        ) : null}
        {current.chest ? (
          <View style={styles.row}>
            <Image source={chestImg} style={styles.gecko} resizeMode="contain" />
            <Text style={[styles.xp, { color: t.colors.text }]}>
              {current.chest.hechas}/{current.chest.porCofre}
            </Text>
          </View>
        ) : null}
      </View>
      {bar ? <Bar {...bar} track={t.colors.border} /> : null}
    </Animated.View>
  );
}

// Cabeza del personaje: SOLO el primer cuadro, sin animación (Oscar, 16 oct).
function Head({ frames }: { frames: ImageSourcePropType[] }) {
  return <Image source={frames[0]} style={styles.head} resizeMode="contain" fadeDuration={0} />;
}

function Bar({ from, to, color, track }: { from: number; to: number; color: string; track: string }) {
  const p = useSharedValue(from);
  useEffect(() => {
    p.value = withDelay(250, withTiming(to, { duration: 700 }));
  }, [p, to]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, p.value)) * 100}%` }));
  return (
    <View style={[styles.track, { backgroundColor: track }]}>
      <Animated.View style={[styles.fill, { backgroundColor: color }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    alignSelf: "center",
    alignItems: "stretch",
    gap: 6,
    minWidth: 150,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderBottomWidth: 3,
    zIndex: 1001,
    elevation: 13,
  },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  gecko: { width: 34, height: 34 },
  head: { width: 40, height: 40 },
  coin: { width: 24, height: 24 },
  xp: { fontFamily: brandFonts.h800, fontSize: 17 },
  track: { height: 7, borderRadius: 4, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 4 },
});
