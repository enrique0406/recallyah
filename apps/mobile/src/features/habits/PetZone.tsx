import { useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Flame } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { geckoName, INCUBATION_DAYS, MAX_POINTS } from "../../domain/pet";
import { usePet } from "./usePet";
import { eggFrames, geckoFrames } from "./petFrames";
import { GeckoPlayer } from "./GeckoPlayer";

const IDLE_FPS = 7;
const INTER_FPS = 11;
const EGG_FPS = 9;

// Zona protagonista de la mascota (PetZone del web), arriba de Hábitos. Anima
// por frames: el gecko en idle (loop); tocalo para la animación de interacción;
// el huevo se rompe/mueve al tocarlo. Barra de fase + racha de conexión.
export function PetZone() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { width } = useWindowDimensions();
  const size = Math.round(Math.min(300, Math.max(210, width * 0.66)));
  const view = usePet();
  const theme = t.scheme;

  // Eclosión al día 3 (el server asigna el tipo).
  const hatching = view.phase === "hatching";
  useEffect(() => {
    if (hatching) view.hatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hatching]);

  // ---- Gecko nacido: idle en loop; tap → inter una vez → vuelve a idle.
  const [estado, setEstado] = useState<"idle" | "inter">("idle");

  // Interacción al COMPLETAR algo (como el web): cuando suben los puntos —1 por
  // cada evento completado— el gecko reproduce su animación de acción. También
  // se dispara al tocarlo.
  const prevPoints = useRef<number | null>(null);
  useEffect(() => {
    if (prevPoints.current === null) {
      prevPoints.current = view.points;
      return;
    }
    if (view.points > prevPoints.current && view.phase === "born") {
      setEstado("inter");
    }
    prevPoints.current = view.points;
  }, [view.points, view.phase]);
  const idleFrames = useMemo(
    () => geckoFrames(view.currentType, view.viewedPhase, "idle", theme),
    [view.currentType, view.viewedPhase, theme],
  );
  const interFrames = useMemo(
    () => geckoFrames(view.currentType, view.viewedPhase, "inter", theme),
    [view.currentType, view.viewedPhase, theme],
  );
  const showInter = estado === "inter" && interFrames.length > 0;

  // ---- Huevo: estático (primer frame); tap → reproduce el "nest" una vez.
  const eggF = useMemo(() => eggFrames("nest"), []);
  const [eggPlaying, setEggPlaying] = useState(false);
  const [eggToken, setEggToken] = useState(0);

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
          <Pressable
            onPress={() => setEstado("inter")}
            accessibilityLabel={`Interactuar con tu gecko ${geckoName(view.currentType)}`}
            // Recorta el aire transparente (arriba sobre todo) del sprite para
            // que el gecko llene el cuadro y no se vea con margen alrededor.
            style={{
              width: size,
              height: Math.round(size * 0.82),
              overflow: "hidden",
              alignItems: "center",
              justifyContent: "flex-end",
            }}
          >
            <GeckoPlayer
              key={`${theme}-${view.viewedPhase}-${showInter ? "inter" : "idle"}`}
              frames={showInter ? interFrames : idleFrames}
              fps={showInter ? INTER_FPS : IDLE_FPS}
              loop={!showInter}
              onEnd={showInter ? () => setEstado("idle") : undefined}
              style={{ width: size, height: size }}
            />
          </Pressable>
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
          <Pressable
            onPress={() => {
              if (!eggF.length) return;
              setEggToken((n) => n + 1);
              setEggPlaying(true);
            }}
            accessibilityLabel="Tocar el huevo"
          >
            {eggPlaying ? (
              <GeckoPlayer
                key={`egg-${eggToken}`}
                frames={eggF}
                fps={EGG_FPS}
                loop={false}
                onEnd={() => setEggPlaying(false)}
                style={{ width: size, height: size }}
              />
            ) : (
              <Image
                source={eggF[0]}
                style={{ width: size, height: size }}
                resizeMode="contain"
                fadeDuration={0}
              />
            )}
          </Pressable>
          <Text style={styles.phaseLabel}>
            Día {Math.min(view.incubated, INCUBATION_DAYS)} de {INCUBATION_DAYS}
          </Text>
          <View style={styles.dots}>
            {Array.from({ length: INCUBATION_DAYS }, (_, i) => (
              <View key={i} style={[styles.dot, i < view.incubated && styles.dotOn]} />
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
      paddingTop: t.spacing.lg,
      paddingBottom: t.spacing.md,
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
    track: { height: 8, borderRadius: t.radius.pill, backgroundColor: t.colors.surface2, overflow: "hidden" },
    fill: { height: "100%", borderRadius: t.radius.pill, backgroundColor: t.colors.done },
    dots: { flexDirection: "row", gap: t.spacing.sm, marginTop: t.spacing.xs },
    dot: { width: 10, height: 10, borderRadius: t.radius.full, backgroundColor: t.colors.surface2 },
    dotOn: { backgroundColor: t.colors.streak },
  });
