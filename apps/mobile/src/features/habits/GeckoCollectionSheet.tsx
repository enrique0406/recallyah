import { useMemo } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Lock, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import type { GeckoType } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { geckoName, GECKO_SPAN } from "../../domain/pet";
import { BottomSheet } from "../../shell/BottomSheet";
import { geckoFrames } from "./petFrames";

const TYPES: GeckoType[] = ["mago", "ninja", "princesa"];
const COMING_SOON = 6; // slots "próximamente" para dar sensación de colección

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

  return (
    <BottomSheet visible={open} onClose={onClose}>
      <View style={styles.head}>
        <Text style={styles.title}>{tr("habits.coleccion.titulo")}</Text>
        <Pressable onPress={onClose} hitSlop={10} style={styles.x} accessibilityLabel={tr("common.cerrar")}>
          <X size={18} color={t.colors.textSoft} />
        </Pressable>
      </View>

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

        {Array.from({ length: COMING_SOON }).map((_, i) => (
          <View key={`soon-${i}`} style={[styles.tile, styles.tileSoon]}>
            <View style={styles.art}>
              <Lock size={24} color={t.colors.border} />
            </View>
            <Text style={styles.name}>???</Text>
          </View>
        ))}
      </View>

      <Text style={styles.note}>{tr("habits.coleccion.nota")}</Text>
    </BottomSheet>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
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
