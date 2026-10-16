import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import * as Haptics from "expo-haptics";
import { create } from "zustand";
import { brandFonts } from "../../theme/fonts";
import { playFx } from "../../lib/sound";
import { useAuth } from "../../auth/AuthContext";
import { useRewardedAds } from "../ads";
import { COINS_KEY } from "../coins/api";
import { SNAPSHOT_KEY } from "../habits/api";
import { CHESTS_KEY, chestFromAd, fetchChests, openChest, type ChestRef, type Prize } from "./api";
import { ChestBackground } from "./ChestBackground";
import { PrizeRoulette } from "./PrizeRoulette";

/* eslint-disable @typescript-eslint/no-require-imports */
const FRAMES = {
  cerrado: require("../../../assets/cofre/cofre-cerrado.png"),
  brillo: require("../../../assets/cofre/cofre-cerrado-brillo.png"),
  luz: require("../../../assets/cofre/cofre-abierto-luz.png"),
  abierto: require("../../../assets/cofre/cofre-abierto.png"),
};
/* eslint-enable @typescript-eslint/no-require-imports */

// Cofre a pantalla completa (spec 8.3). Cofre recto → clic → se abre rápido
// (~0,35 s: cerrado-brillo → abierto-luz → abierto) → desaparece → ruleta que
// se detiene en el premio del servidor → "Ver anuncio = 1 cofre común"
// (llamativo) + "Recibir". Los cofres se encolan: al cerrar uno sale el
// siguiente. No es un <Modal> de RN porque AdMob no se presenta encima de uno.

const useChestQueue = create<{ queue: ChestRef[] }>(() => ({ queue: [] }));

/** Muestra estos cofres (sin repetir los que ya están en la fila). */
export function showChests(list: ChestRef[], first = false): void {
  if (!list.length) return;
  useChestQueue.setState((s) => {
    const nuevos = list.filter((c) => !s.queue.some((q) => q.id === c.id));
    return { queue: first ? [s.queue[0], ...nuevos, ...s.queue.slice(1)].filter(Boolean) : [...s.queue, ...nuevos] };
  });
}

type Phase = "cerrado" | "abriendo" | "ruleta" | "listo";

export function ChestScreen() {
  const { status } = useAuth();
  const queue = useChestQueue((s) => s.queue);
  const current = queue[0];

  // Cofres que quedaron sin abrir (p. ej. ganados en la web): se muestran al entrar.
  const { data } = useQuery({ queryKey: CHESTS_KEY, queryFn: fetchChests, enabled: status === "authed" });
  const shownBoot = useRef(false);
  useEffect(() => {
    if (shownBoot.current || !data) return;
    shownBoot.current = true;
    // Al entrar a la app: un instante después de que pinta la pantalla, no encima del splash.
    const cerrados = data.cerrados;
    if (cerrados.length) setTimeout(() => showChests(cerrados), 700);
  }, [data]);
  useEffect(() => {
    if (status !== "authed") {
      shownBoot.current = false;
      useChestQueue.setState({ queue: [] });
    }
  }, [status]);

  if (!current || status !== "authed") return null;
  return <ChestView key={current.id} chest={current} />;
}

function ChestView({ chest }: { chest: ChestRef }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const ads = useRewardedAds();
  const { data: state } = useQuery({ queryKey: CHESTS_KEY, queryFn: fetchChests });

  const [phase, setPhase] = useState<Phase>("cerrado");
  const [frame, setFrame] = useState<keyof typeof FRAMES>("cerrado");
  const [prize, setPrize] = useState<Prize | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adBusy, setAdBusy] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => playFx("cofre-aparece"), []);

  // El botón atrás de Android no cierra el cofre a medias.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => sub.remove();
  }, []);

  const epico = chest.kind === "morado";
  // Oscar (16 oct): un poco más pequeño (antes 60 % del ancho).
  const chestW = Math.min(width * 0.46, height * 0.28, 250);

  // Reposo: sube y baja apenas, siempre recto (sin inclinarse ni temblar).
  const bob = useSharedValue(0);
  useEffect(() => {
    bob.value = withRepeat(withSequence(withTiming(-6, { duration: 900, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 900, easing: Easing.inOut(Easing.sin) })), -1);
  }, [bob]);
  // Al abrir: un "pop" corto (crece y vuelve), siempre recto.
  const pop = useSharedValue(1);
  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }, { scale: pop.value }] }));

  async function pedirPremio() {
    setError(null);
    try {
      const r = await openChest(chest.id);
      setPrize(r.prize);
    } catch {
      setError(t("cofre.errorAbrir"));
    }
  }

  function abrir() {
    if (phase !== "cerrado") return;
    setPhase("abriendo");
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    playFx("cofre-toque");
    void pedirPremio(); // en paralelo con la animación
    bob.value = withTiming(0, { duration: 100 });
    pop.value = withSequence(withTiming(1.08, { duration: 110, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 220, easing: Easing.out(Easing.back(2)) }));
    setFrame("brillo");
    timers.current.push(setTimeout(() => (setFrame("luz"), playFx("cofre-abre")), 120));
    timers.current.push(setTimeout(() => setFrame("abierto"), 240));
    // Abierto a los ~0,35 s; se ve un instante y desaparece → ruleta.
    timers.current.push(setTimeout(() => setPhase("ruleta"), 650));
  }

  function alDetenerse() {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setPhase("listo");
    playFx("ruleta-para");
    timers.current.push(setTimeout(() => playFx("premio"), 220));
  }

  function refrescar() {
    void qc.invalidateQueries({ queryKey: COINS_KEY });
    void qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });
    void qc.invalidateQueries({ queryKey: CHESTS_KEY });
  }

  function recibir() {
    playFx("recibir");
    refrescar();
    useChestQueue.setState((s) => ({ queue: s.queue.slice(1) }));
  }

  async function verAnuncio() {
    if (adBusy) return;
    setAdBusy(true);
    setError(null);
    const watchId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const r = await ads.ver();
    try {
      if (!r.earned) {
        if (r.error) setError(t("cofre.anuncioError"));
        return;
      }
      const nuevo = await chestFromAd(watchId);
      if (nuevo) showChests([{ ...nuevo, source: "anuncio" }], true);
      recibir();
    } catch {
      setError(t("cofre.anuncioError"));
    } finally {
      setAdBusy(false);
    }
  }

  const sub =
    chest.source === "anuncio"
      ? t("cofre.porAnuncio")
      : chest.source === "desafio"
        ? t("cofre.porDesafio")
        : chest.source === "liga"
          ? t("cofre.porLiga")
          : chest.source === "tienda"
            ? t("inventario.porTienda")
          : epico
            ? t("cofre.epicoSub")
            : t("cofre.porRutinas", { n: state?.rutinas.porCofre ?? 3 });

  const puedeAnuncio = ads.disponible;
  const enRuleta = phase === "ruleta" || phase === "listo";

  return (
    <Animated.View style={StyleSheet.absoluteFill} entering={FadeIn.duration(180)} exiting={FadeOut.duration(160)}>
      <ChestBackground kind={chest.kind} />
      <View style={[styles.body, { paddingTop: insets.top + height * 0.08, paddingBottom: insets.bottom + 28 }]}>
        <Animated.View key={enRuleta ? "premio" : "cofre"} entering={FadeInDown.duration(260).delay(60)} style={{ alignItems: "center" }}>
          <Text style={styles.title} adjustsFontSizeToFit numberOfLines={1}>
            {enRuleta ? t("cofre.tuPremio") : epico ? t("cofre.epico") : t("cofre.ganaste")}
          </Text>
          {!enRuleta ? <Text style={styles.sub}>{sub}</Text> : null}
        </Animated.View>

        <View style={styles.middle}>
          {!enRuleta ? (
            <Animated.View entering={ZoomIn.springify().damping(13).mass(0.55).stiffness(220)} exiting={FadeOut.duration(180)} style={{ alignItems: "center" }}>
              <Pressable onPress={abrir} hitSlop={20} accessibilityRole="button" accessibilityLabel={t("cofre.tocar")}>
                <Animated.View style={bobStyle}>
                  {/* Los 4 cuadros montados a la vez (solo cambia la opacidad): cambiar el
                      source obliga a decodificar y deja un parpadeo. */}
                  <View style={{ width: chestW, height: chestW }}>
                    {(Object.keys(FRAMES) as (keyof typeof FRAMES)[]).map((k) => (
                      <Image
                        key={k}
                        source={FRAMES[k]}
                        fadeDuration={0}
                        style={[StyleSheet.absoluteFill, { opacity: k === frame ? 1 : 0 }]}
                        resizeMode="contain"
                      />
                    ))}
                  </View>
                </Animated.View>
              </Pressable>
              <Text style={[styles.hint, phase !== "cerrado" && { opacity: 0 }]}>{t("cofre.tocar")}</Text>
            </Animated.View>
          ) : prize ? (
            <Animated.View entering={FadeIn.duration(220)} style={{ width: "100%" }}>
              <PrizeRoulette kind={chest.kind} prize={prize} width={Math.min(width - 48, 420)} onDone={alDetenerse} />
            </Animated.View>
          ) : error ? null : (
            <ActivityIndicator color="#fff" size="large" />
          )}
        </View>

        <View style={styles.footer}>
          {error ? (
            <>
              <Text style={styles.error}>{error}</Text>
              {!prize ? (
                <Pressable onPress={() => void pedirPremio()} style={styles.plainBtn}>
                  <Text style={styles.plainTxt}>{t("cofre.reintentar")}</Text>
                </Pressable>
              ) : null}
            </>
          ) : null}
          {phase === "listo" ? (
            <Animated.View entering={FadeIn.duration(220)} style={styles.buttons}>
              {puedeAnuncio ? <AdButton busy={adBusy} label={adBusy ? t("cofre.anuncioCargando") : t("cofre.anuncio")} onPress={() => void verAnuncio()} /> : null}
              <Pressable onPress={recibir} disabled={adBusy} style={({ pressed }) => [styles.plainBtn, pressed && { opacity: 0.7 }]} accessibilityRole="button">
                <Text style={styles.plainTxt}>{t("cofre.recibir")}</Text>
              </Pressable>
            </Animated.View>
          ) : !enRuleta && state && phase === "cerrado" ? (
            <Text style={styles.counter}>{t("cofre.faltanMorado", { count: state.faltanMorado })}</Text>
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
}

// Botón llamativo: dorado con labio, late suave para que se note.
function AdButton({ label, busy, onPress }: { label: string; busy: boolean; onPress: () => void }) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(withSequence(withTiming(1.05, { duration: 650 }), withTiming(1, { duration: 650 })), -1);
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <Animated.View style={[{ width: "100%" }, style]}>
      <Pressable onPress={onPress} disabled={busy} style={({ pressed }) => [styles.adBtn, pressed && { transform: [{ translateY: 2 }], borderBottomWidth: 3 }]} accessibilityRole="button">
        <Text style={styles.adIcon}>▶</Text>
        <Text style={styles.adTxt} adjustsFontSizeToFit numberOfLines={1}>
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: "center", paddingHorizontal: 24 },
  title: { color: "#fff", fontFamily: brandFonts.h800, fontSize: 32, textAlign: "center" },
  sub: { color: "#fff", fontFamily: brandFonts.body600, fontSize: 15, marginTop: 6, textAlign: "center", opacity: 0.95 },
  middle: { flex: 1, width: "100%", alignItems: "center", justifyContent: "center" },
  hint: { color: "#fff", fontFamily: brandFonts.h700, fontSize: 15, marginTop: 18 },
  footer: { width: "100%", maxWidth: 420, alignItems: "center", gap: 10, minHeight: 120, justifyContent: "flex-end" },
  buttons: { width: "100%", alignItems: "center", gap: 12 },
  adBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#FFD166",
    borderRadius: 999,
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderBottomWidth: 5,
    borderBottomColor: "#E0A92E",
  },
  adIcon: { color: "#2B1D2E", fontSize: 16 },
  adTxt: { color: "#2B1D2E", fontFamily: brandFonts.h800, fontSize: 18, flexShrink: 1 },
  plainBtn: { paddingVertical: 12, paddingHorizontal: 32, borderRadius: 999, borderWidth: 2, borderColor: "rgba(255,255,255,0.7)" },
  plainTxt: { color: "#fff", fontFamily: brandFonts.h700, fontSize: 16 },
  counter: { color: "#fff", fontFamily: brandFonts.body600, fontSize: 14, opacity: 0.9 },
  error: { color: "#fff", fontFamily: brandFonts.body600, fontSize: 14, textAlign: "center" },
});
