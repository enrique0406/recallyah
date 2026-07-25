import { useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Info } from "lucide-react-native";
import type { GeckoType } from "@recallyah/schemas";
import { ApiError } from "@recallyah/api-client";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { geckoName } from "../../domain/pet";
import { dialogConfirm, dialogError, dialogExito, dialogInfo } from "../../shell/dialog";
import { geckoFrames } from "../habits/petFrames";
import { usePet } from "../habits/usePet";
import { useGeckos } from "./useGeckos";

const GECKCOIN = require("../../../assets/coins/geckcoin.png");
const GCOIN = require("../../../assets/coins/gcoin.png");

// Días conectados seguidos para que aparezca la oferta.
const STREAK_TO_UNLOCK = 3;
const ALL_GECKOS: GeckoType[] = ["princesa", "mago", "ninja"];

// Color de cada personaje (tomado de su arte) + una línea de gancho.
const META: Record<GeckoType, { color: string; color2: string; tagline: string }> = {
  mago: { color: "#7A2E86", color2: "#A24FB0", tagline: "Un hechicero para acompañar tu racha." },
  princesa: { color: "#C93A6E", color2: "#9B3FC4", tagline: "La realeza de tu constancia." },
  ninja: { color: "#3E9B34", color2: "#B0413F", tagline: "Disciplina silenciosa, día tras día." },
};

// Oferta de PERSONAJES DE RACHA en la tienda. Aparece tras 3 días conectados y
// solo muestra los geckos que todavía NO tenés (nacido + progreso + comprados). El
// switch alterna entre los dos disponibles; cada uno es su propio "modal" con
// retrato recortado, gancho y las dos formas de pago. Espejo de la web.
export function GeckoOffer() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const pet = usePet();
  const { owned: comprados, prices, comprar, comprando } = useGeckos();

  const [sel, setSel] = useState<GeckoType | null>(null);
  const [busy, setBusy] = useState(false);

  // Ya tuyos = desbloqueados por progreso (nacido primero) ∪ comprados.
  const yaTengo = useMemo(
    () => new Set<GeckoType>([...pet.order.slice(0, pet.unlocked), ...comprados]),
    [pet.order, pet.unlocked, comprados],
  );
  const enVenta = ALL_GECKOS.filter((g) => !yaTengo.has(g));
  const activo: GeckoType | undefined = sel && enVenta.includes(sel) ? sel : enVenta[0];

  // No hay oferta si: no llegó a la racha, o ya los tenés todos.
  if (pet.connStreak < STREAK_TO_UNLOCK || !activo) return null;

  const meta = META[activo];
  const art = geckoFrames(activo, 1, "idle", t.scheme)[0];
  const trabajando = busy || comprando;

  const buy = async (currency: "geckcoin" | "gcoin") => {
    if (trabajando) return;
    // Mismo criterio que el resto de la tienda: gastar monedas se confirma antes.
    const ok = await dialogConfirm({
      title: `¿Desbloquear a ${geckoName(activo)}?`,
      message: `Te cuesta ${prices[currency]} ${currency}. Las monedas gastadas no se devuelven.`,
      confirmText: "Comprar",
    });
    if (!ok) return;
    setBusy(true);
    try {
      await comprar(activo, currency);
      void dialogExito(
        "¡Listo!",
        `${geckoName(activo)} desbloqueado. Ya lo tenés en tu colección de geckos.`,
      );
    } catch (e) {
      void dialogError("Ups", e instanceof ApiError ? e.message : "No se pudo completar la compra.");
    } finally {
      setBusy(false);
    }
  };

  const verProgreso = () =>
    void dialogInfo(
      "También gratis",
      "Los personajes también se desbloquean solos al progresar tus geckos (en orden aleatorio). Comprarlos es solo el atajo.",
    );

  return (
    <View style={[styles.card, { borderColor: meta.color, shadowColor: meta.color }]}>
      <View style={styles.top}>
        <Text style={[styles.eyebrow, { color: meta.color2 }]}>PERSONAJES DE RACHA</Text>
        <Pressable onPress={verProgreso} hitSlop={8} style={styles.infoBtn} accessibilityLabel="Cómo se desbloquean">
          <Info size={16} color="#cfd3d8" />
        </Pressable>
      </View>

      {/* Switch entre los personajes en venta (solo si hay más de uno). */}
      {enVenta.length > 1 && (
        <View style={styles.switch}>
          {enVenta.map((g) => (
            <Pressable
              key={g}
              onPress={() => setSel(g)}
              style={[styles.switchOpt, g === activo && { backgroundColor: META[g].color }]}
            >
              <Text style={[styles.switchTxt, g === activo && styles.switchTxtOn]}>{geckoName(g)}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.body}>
        <View style={styles.portrait}>
          {art ? <Image source={art} style={styles.portraitImg} resizeMode="contain" /> : null}
        </View>

        <View style={styles.info}>
          <Text style={styles.name}>{geckoName(activo)}</Text>
          <Text style={styles.tag}>{meta.tagline}</Text>

          <View style={styles.buys}>
            <Pressable
              style={[styles.buy, { backgroundColor: meta.color }, trabajando && styles.buyOff]}
              onPress={() => void buy("geckcoin")}
              disabled={trabajando}
            >
              {busy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Image source={GECKCOIN} style={styles.buyCoin} resizeMode="contain" />
                  <Text style={styles.buyN}>{prices.geckcoin}</Text>
                  <Text style={styles.buyU}>geckcoin</Text>
                </>
              )}
            </Pressable>
            <Pressable
              style={[styles.buy, { backgroundColor: meta.color }, trabajando && styles.buyOff]}
              onPress={() => void buy("gcoin")}
              disabled={trabajando}
            >
              <Image source={GCOIN} style={styles.buyCoin} resizeMode="contain" />
              <Text style={styles.buyN}>{prices.gcoin}</Text>
              <Text style={styles.buyU}>gcoin</Text>
            </Pressable>
          </View>

          <Pressable onPress={verProgreso} style={styles.hint} hitSlop={6}>
            <Info size={12} color="#9aa0a6" />
            <Text style={styles.hintTxt}>o desbloquealo gratis por progreso</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    // Vive dentro del mueble oscuro de la tienda: card oscura con anillo del color
    // del personaje.
    card: {
      marginTop: 16,
      padding: 14,
      borderRadius: 18,
      borderWidth: 2,
      backgroundColor: "#14161b",
      shadowOpacity: 0.5,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 8 },
      elevation: 6,
    },
    top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
    eyebrow: { fontFamily: brandFonts.h700, fontSize: 11, letterSpacing: 1 },
    infoBtn: {
      width: 26,
      height: 26,
      borderRadius: t.radius.full,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.08)",
    },
    switch: {
      flexDirection: "row",
      gap: 4,
      padding: 4,
      marginBottom: 12,
      borderRadius: t.radius.full,
      backgroundColor: "rgba(255,255,255,0.06)",
    },
    switchOpt: { flex: 1, paddingVertical: 8, borderRadius: t.radius.full, alignItems: "center" },
    switchTxt: { fontFamily: brandFonts.h700, fontSize: 13, color: "#aeb4bb" },
    switchTxtOn: { color: "#fff" },
    body: { flexDirection: "row", gap: 14 },
    portrait: {
      width: 116,
      height: 116,
      borderRadius: 14,
      overflow: "hidden",
      backgroundColor: "#0e1013",
    },
    // El arte es un retrato alto con mucho margen; se agranda y se sube para
    // encuadrar cabeza + torso (no el cuerpo entero).
    portraitImg: { position: "absolute", width: 150, height: 225, left: -17, top: -72 },
    info: { flex: 1, minWidth: 0 },
    name: { fontFamily: brandFonts.h800, fontSize: 20, color: "#f2f4f6" },
    tag: { fontFamily: brandFonts.body600, fontSize: 12.5, lineHeight: 17, color: "#aeb4bb", marginTop: 2, marginBottom: 10 },
    buys: { gap: 8 },
    buy: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 9,
      paddingHorizontal: 12,
      borderRadius: 12,
    },
    buyOff: { opacity: 0.6 },
    buyCoin: { width: 20, height: 20 },
    buyN: { fontFamily: brandFonts.h800, fontSize: 15, color: "#fff" },
    buyU: { fontFamily: brandFonts.body600, fontSize: 12, color: "rgba(255,255,255,0.85)" },
    hint: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 10 },
    hintTxt: { fontFamily: brandFonts.body600, fontSize: 12, color: "#9aa0a6" },
  });
