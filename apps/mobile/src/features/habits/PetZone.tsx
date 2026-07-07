import { useEffect, useMemo } from "react";
import { Image, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Flame } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { geckoName, INCUBATION_DAYS, MAX_POINTS } from "../../domain/pet";
import { usePet } from "./usePet";
import { EGG_SPRITE, geckoSprite } from "./petSprites";

// Zona protagonista de la mascota (PetZone del web), arriba de Hábitos. v1
// ESTÁTICA: muestra el huevo (incubando) o el gecko de la fase actual con su
// barra de progreso y la racha de conexión. La animación por frames llega en v2.
export function PetZone() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { width } = useWindowDimensions();
  const size = Math.round(Math.min(180, Math.max(128, width * 0.42)));
  const view = usePet();
  const theme = t.scheme;

  // Al llegar al día 3 sin eclosionar, disparamos la eclosión (el server asigna
  // el tipo). Reintenta al revisitar si el server aún no respondió.
  const hatching = view.phase === "hatching";
  useEffect(() => {
    if (hatching) view.hatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hatching]);

  const header =
    view.phase === "born"
      ? geckoName(view.currentType)
      : view.phase === "hatching"
        ? "¡Naciendo!"
        : "Incubando";

  return (
    <View style={styles.zone}>
      <Text style={[styles.header, view.phase !== "born" && styles.headerLabel]}>{header}</Text>

      {view.phase === "born" && view.currentType ? (
        <>
          <Image
            source={geckoSprite(view.currentType, view.viewedPhase, theme)}
            style={{ width: size, height: size }}
            resizeMode="contain"
          />
          <Text style={styles.phaseLabel}>Fase {view.viewedPhase} de 3</Text>

          <View style={styles.streak}>
            <Flame size={16} color={t.colors.streak} />
            <Text style={styles.streakText}>
              {view.connStreak} {view.connStreak === 1 ? "día" : "días"} en Recallyah
            </Text>
          </View>

          <View style={styles.progress}>
            <Text style={styles.progressText}>
              Fase {view.viewedPhase} · {Math.min(view.within, MAX_POINTS)}/{view.target} pts
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round(view.progress * 100)}%` }]} />
            </View>
          </View>
        </>
      ) : (
        <>
          <Image source={EGG_SPRITE} style={{ width: size, height: size }} resizeMode="contain" />
          <Text style={styles.phaseLabel}>
            Día {Math.min(view.incubated, INCUBATION_DAYS)} de {INCUBATION_DAYS}
          </Text>
          <View style={styles.dots}>
            {Array.from({ length: INCUBATION_DAYS }, (_, i) => (
              <View
                key={i}
                style={[styles.dot, i < view.incubated && styles.dotOn]}
              />
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    zone: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.lg,
      paddingVertical: t.spacing.xl,
      paddingHorizontal: t.spacing.lg,
      alignItems: "center",
      gap: t.spacing.sm,
      ...t.shadow.card,
    },
    header: { fontSize: t.fontSize.brand, fontFamily: brandFonts.h800, color: t.colors.text },
    headerLabel: {
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.h700,
      color: t.colors.textSoft,
      textTransform: "uppercase",
      letterSpacing: t.letterSpacing.eyebrow,
    },
    phaseLabel: { fontSize: t.fontSize.small, fontFamily: brandFonts.body600, color: t.colors.textSoft },
    streak: { flexDirection: "row", alignItems: "center", gap: 6 },
    streakText: { fontSize: t.fontSize.body, fontFamily: brandFonts.h700, color: t.colors.streakText },
    progress: { alignSelf: "stretch", gap: t.spacing.xs, marginTop: t.spacing.xs },
    progressText: { fontSize: t.fontSize.meta, fontFamily: brandFonts.body600, color: t.colors.textSoft },
    track: {
      height: 8,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surface2,
      overflow: "hidden",
    },
    fill: { height: "100%", borderRadius: t.radius.pill, backgroundColor: t.colors.done },
    dots: { flexDirection: "row", gap: t.spacing.sm, marginTop: t.spacing.xs },
    dot: {
      width: 10,
      height: 10,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.surface2,
    },
    dotOn: { backgroundColor: t.colors.streak },
  });
