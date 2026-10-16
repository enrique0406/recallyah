import { useMemo, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Check, Lock, X } from "lucide-react-native";
import { FONDOS } from "./fondos";
import { useFondo } from "./fondos/useFondo";
import { useFondosTiene } from "./fondos/useFondosTiene";
import { dialogInfo } from "../../shell/dialog";
import { useTranslation } from "react-i18next";
import type { GeckoType } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { tic } from "../../lib/sound";
import { brandFonts } from "../../theme/fonts";
import { geckoName, GECKO_SPAN } from "../../domain/pet";
import { BottomSheet } from "../../shell/BottomSheet";
import { geckoFrames } from "./petFrames";

const TYPES: GeckoType[] = ["mago", "ninja", "princesa"];
/** Cuadros totales de la colección (los que faltan salen con "???"). */
const PROXIMOS_TOTAL = 15;
/* eslint-disable @typescript-eslint/no-require-imports */
const FONDO_THUMB: Record<string, number> = {
  bosque: require("../../../assets/fondos/bosque.jpg"),
  castillo: require("../../../assets/fondos/castillo.jpg"),
  pagoda: require("../../../assets/fondos/pagoda.jpg"),
  volcan: require("../../../assets/fondos/volcan.jpg"),
  playa: require("../../../assets/fondos/playa.jpg"),
  nevado: require("../../../assets/fondos/nevado.jpg"),
};
/* eslint-enable @typescript-eslint/no-require-imports */

// Hoja "Tus geckos" (espeja GeckoCollectionSheet del web): grilla con los tipos
// (desbloqueados a color, el resto en silueta) + slots con candado. Tocá uno
// desbloqueado para mirarlo en el PetZone.
export function GeckoCollectionSheet({
  open,
  onClose,
  unlockedTypes,
  progress,
  selected,
  onSelect,
  theme,
}: {
  open: boolean;
  onClose: () => void;
  unlockedTypes: GeckoType[];
  progress: Partial<Record<GeckoType, number>>;
  selected: GeckoType | null;
  onSelect: (t: GeckoType) => void;
  theme: "light" | "dark";
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  // Oscar (16 oct): dos pestañas (Personajes | Fondos) — antes iban una debajo de
  // la otra en la misma hoja y se trababa/encimaba.
  const [tab, setTab] = useState<"geckos" | "fondos">("geckos");

  return (
    <BottomSheet visible={open} onClose={onClose} heightPct={0.78}>
      <View style={styles.head}>
        <Text style={styles.title}>{tr("habits.coleccion.titulo")}</Text>
        <Pressable onPress={onClose} hitSlop={10} style={styles.x} accessibilityLabel={tr("common.cerrar")}>
          <X size={18} color={t.colors.textSoft} />
        </Pressable>
      </View>

      <View style={styles.tabs}>
        {(["geckos", "fondos"] as const).map((k) => (
          <Pressable key={k} onPress={() => { tic(); setTab(k); }} style={[styles.tab, tab === k && styles.tabOn]} accessibilityRole="tab">
            <Text style={[styles.tabTxt, tab === k && styles.tabTxtOn]}>{tr(`general.habitos.${k}`)}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
      {tab === "geckos" ? (
      <>
      <View style={styles.grid}>
        {TYPES.map((tipo) => {
          const unlocked = unlockedTypes.includes(tipo);
          const pts = progress[tipo];
          const pct = pts != null ? Math.round((Math.min(pts, GECKO_SPAN) / GECKO_SPAN) * 100) : 0;
          const art = geckoFrames(tipo, 1, "idle", theme)[0];
          const isSel = selected === tipo;
          return (
            <Pressable
              key={tipo}
              disabled={!unlocked}
              onPress={() => onSelect(tipo)}
              style={[styles.tile, isSel && styles.tileSel]}
              accessibilityLabel={
                unlocked
                  ? tr("habits.coleccion.ver", { name: geckoName(tipo) })
                  : tr("habits.coleccion.bloqueado")
              }
            >
              <View style={styles.art}>
                {art && (
                  <Image
                    source={art}
                    style={styles.artImg}
                    resizeMode="contain"
                    fadeDuration={0}
                    tintColor={unlocked ? undefined : t.colors.surface2}
                  />
                )}
              </View>
              <Text style={styles.name} numberOfLines={1}>
                {unlocked ? geckoName(tipo) : "???"}
              </Text>
              {unlocked && pts != null && (
                <>
                  <View style={styles.bar}>
                    <View style={[styles.barFill, { width: `${pct}%` }]} />
                  </View>
                  <Text style={styles.pts}>
                    {Math.min(pts, GECKO_SPAN)}/{GECKO_SPAN}
                  </Text>
                </>
              )}
            </Pressable>
          );
        })}
        {/* Personajes que vienen (Oscar, 16 oct): cuadros con "???" hasta
            completar 15; se van reemplazando a medida que se agregan geckos. */}
        {Array.from({ length: Math.max(0, PROXIMOS_TOTAL - TYPES.length) }, (_, i) => (
          <View key={`prox-${i}`} style={[styles.tile, { opacity: 0.7 }]} accessibilityLabel={tr("habits.coleccion.bloqueado")}>
            <View style={[styles.art, { alignItems: "center", justifyContent: "center" }]}>
              <Text style={{ fontFamily: brandFonts.h800, fontSize: 30, color: t.colors.textFaint }}>?</Text>
            </View>
            <Text style={styles.name} numberOfLines={1}>???</Text>
          </View>
        ))}
      </View>

      <Text style={styles.note}>{tr("habits.coleccion.nota")}</Text>
      </>
      ) : (
        <FondoPicker />
      )}
      </ScrollView>
    </BottomSheet>
  );
}

// Fondos de Hábitos: el crema es gratis; los demás se compran en la Tienda o
// salen en el cofre morado. Los que no tiene van con candado.
function FondoPicker() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const sel = useFondo((s) => s.id);
  const setFondo = useFondo((s) => s.set);
  const tiene = useFondosTiene();
  return (
    <View style={styles.grid}>
      {FONDOS.map((f) => {
        const bloqueado = !!tiene && !tiene.has(f.id);
        const on = f.id === sel && !bloqueado;
        return (
          <Pressable
            key={f.id}
            onPress={() => (bloqueado ? void dialogInfo(tr(f.nameKey), tr("inventario.fondoBloqueado")) : setFondo(f.id))}
            style={[styles.tile, on && styles.tileSel, bloqueado && styles.tileSoon]}
          >
            <View style={[styles.art, { backgroundColor: f.floor || t.colors.bg, borderRadius: 10, overflow: "hidden" }]}>
              {FONDO_THUMB[f.id] ? <Image source={FONDO_THUMB[f.id]} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
              {on ? <Check size={22} color={f.dark ? "#fff" : t.colors.text} /> : null}
              {bloqueado ? <Lock size={20} color={f.dark ? "#fff" : t.colors.text} /> : null}
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {tr(f.nameKey)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    tabs: { flexDirection: "row", borderBottomWidth: 3, borderBottomColor: t.colors.border, marginBottom: t.spacing.md },
    tab: { flex: 1, alignItems: "center", paddingVertical: 10, marginBottom: -3, borderBottomWidth: 4, borderBottomColor: "transparent", borderRadius: 2 },
    tabOn: { borderBottomColor: t.colors.accent },
    tabTxt: { fontFamily: brandFonts.h800, fontSize: 14, letterSpacing: 1, textTransform: "uppercase", color: t.colors.textSoft },
    tabTxtOn: { color: t.colors.accent },
    section: { fontFamily: brandFonts.h700, fontSize: 12, letterSpacing: 0.5, color: t.colors.textFaint, marginBottom: 8, textTransform: "uppercase" },
    divider: { height: 1, backgroundColor: t.colors.border, marginVertical: t.spacing.md },
    head: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: t.spacing.md,
    },
    title: { fontSize: t.fontSize.title, fontFamily: brandFonts.h700, color: t.colors.text },
    x: {
      width: 32,
      height: 32,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm },
    tile: {
      width: "31%",
      borderRadius: t.radius.md,
      backgroundColor: t.colors.surface2,
      borderWidth: 2,
      borderColor: "transparent",
      paddingVertical: t.spacing.sm,
      paddingHorizontal: t.spacing.xs,
      alignItems: "center",
      gap: 4,
    },
    tileSel: { borderColor: t.colors.accent },
    tileSoon: { opacity: 0.6 },
    art: { width: "100%", aspectRatio: 1, alignItems: "center", justifyContent: "center" },
    artImg: { width: "100%", height: "100%" },
    name: { fontSize: t.fontSize.meta, fontFamily: brandFonts.body700, color: t.colors.text },
    bar: {
      alignSelf: "stretch",
      height: 6,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surface,
      overflow: "hidden",
    },
    barFill: { height: "100%", borderRadius: t.radius.pill, backgroundColor: t.colors.accent },
    pts: { fontSize: 11, fontFamily: brandFonts.body600, color: t.colors.textSoft },
    note: {
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
      textAlign: "center",
      marginTop: t.spacing.md,
    },
  });
