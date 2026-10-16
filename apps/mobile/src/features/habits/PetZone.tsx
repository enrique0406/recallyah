import { useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { runOnJS } from "react-native-reanimated";
import { ChevronLeft, ChevronRight, LayoutGrid } from "lucide-react-native";
import { FlameIcon } from "../../components/FlameIcon";
import { useTranslation } from "react-i18next";
import type { GeckoType } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { geckoName, geckoPhase, GECKO_SPAN, INCUBATION_DAYS, PHASE_BOUNDS } from "../../domain/pet";
import { usePet } from "./usePet";
import { eggFrames, geckoFrames } from "./petFrames";
import { GeckoPlayer } from "./GeckoPlayer";
import { GeckoCollectionSheet } from "./GeckoCollectionSheet";
import { useGeckos } from "../geckos/useGeckos";

const IDLE_FPS = 7;
const INTER_FPS = 11;
const EGG_FPS = 9;
const STAGE_CROP = 0.82;

// Zona protagonista de la mascota (PetZone del web), arriba de Hábitos. Anima
// por frames: el gecko en idle (loop); tocalo para la animación de interacción;
// el huevo se rompe/mueve al tocarlo. Barra de fase + racha de conexión.
// dark: el fondo de Hábitos es oscuro → textos claros. onFeetY: alto (dentro de
// la zona) donde quedan los pies del gecko, para pararlo sobre la plataforma.
export function PetZone({ dark = false, onFeetY }: { dark?: boolean; onFeetY?: (y: number) => void } = {}) {
  const ink = dark ? "#ffffff" : undefined;
  const inkSoft = dark ? "rgba(255,255,255,0.8)" : undefined;
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { width } = useWindowDimensions();
  const size = Math.round(Math.min(300, Math.max(210, width * 0.66)));
  const eggSize = Math.round(size * 0.64); // el huevo va más chico que el gecko
  const view = usePet();
  const theme = t.scheme;

  // Geckos COMPRADOS: desbloqueados directo. Van PRIMERO en el orden (después del
  // nacido), así los puntos los completan antes de abrir por progreso al que falta.
  const purchasedGeckos = useGeckos().owned;
  // Orden OWNED-FIRST: nacido → comprados → resto. Cada gecko su propio 0→2700.
  const order = useMemo(() => {
    const base = view.order;
    if (base.length === 0) return base;
    const [born, ...rest] = base;
    const owned = rest.filter((g) => purchasedGeckos.includes(g));
    const locked = rest.filter((g) => !purchasedGeckos.includes(g));
    return [born, ...owned, ...locked];
  }, [view.order, purchasedGeckos]);
  const geckoProgress = (i: number) =>
    Math.max(0, Math.min(GECKO_SPAN, view.points - i * GECKO_SPAN));
  // Desbloqueados = los que poseés (nacido + comprados) + los que abrió el progreso.
  // Para abrir el SIGUIENTE por progreso hay que completar TODOS los que ya tenés.
  const ownedBase = 1 + order.slice(1).filter((g) => purchasedGeckos.includes(g)).length;
  const unlocked = Math.min(order.length || 1, Math.max(ownedBase, Math.floor(view.points / GECKO_SPAN) + 1));
  const currentIdx = Math.min(Math.floor(view.points / GECKO_SPAN), Math.max(0, order.length - 1));
  const currentType = order[currentIdx] ?? view.currentType;
  const within = geckoProgress(currentIdx);

  // Eclosión al día 3 (el server asigna el tipo).
  const hatching = view.phase === "hatching";
  useEffect(() => {
    if (hatching) view.hatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hatching]);

  // ---- Gecko nacido: idle en loop; tap → inter una vez → vuelve a idle.
  const [estado, setEstado] = useState<"idle" | "inter">("idle");

  // Gecko que se MIRA (colección). Por defecto el activo; mientras todavía se
  // están desbloqueando geckos, sigue al que progresa (patrón del web). Una vez
  // desbloqueados los 3, el progreso ya no lo mueve: desde ahí manda SOLO la
  // selección del usuario (botón/hoja de colección).
  const [viewType, setViewType] = useState<GeckoType | null>(currentType);
  const [collOpen, setCollOpen] = useState(false);
  const allUnlocked = order.length > 0 && unlocked >= order.length;
  const seenType = useRef(currentType);
  if (!allUnlocked && currentType !== seenType.current) {
    seenType.current = currentType;
    setViewType(currentType);
  }
  const activeType = viewType ?? currentType;
  const viewIdx = activeType ? order.indexOf(activeType) : -1;
  // Cada gecko muestra SU progreso: antes del activo completos, el activo parcial,
  // y los de después (p. ej. un comprado sin llegar) en 0.
  const viewedWithin = viewIdx >= 0 ? geckoProgress(viewIdx) : within;
  const viewedPhase = geckoPhase(viewedWithin);

  // Fase que se está MIRANDO (‹ ›). Se resetea a la fase actual al cambiar de
  // gecko o al evolucionar (ajuste en render, patrón del web).
  const [viewPhase, setViewPhase] = useState(viewedPhase);
  const seenKey = useRef(`${activeType}:${viewedPhase}`);
  const key = `${activeType}:${viewedPhase}`;
  if (seenKey.current !== key) {
    seenKey.current = key;
    setViewPhase(viewedPhase);
  }
  const lockedView = viewPhase > viewedPhase; // fase aún no desbloqueada
  const canInteract = !lockedView;

  // El gecko de fase 1 es una cría: en el arte ocupa una porción mucho menor
  // de su lienzo que el adulto (personaje: ~32-43% del alto según el tipo,
  // contra ~65-68% en fases 2/3 — medido sobre los frames reales de los 3
  // tipos) y encima trae más "piso" transparente bajo los pies (pies al 76.9%
  // del lienzo, contra ~86.6% en fases 2/3). Sin corregir, se ve chico. Se
  // compensa en dos pasos, sin tocar el alto del contenedor (así no salta el
  // layout al cambiar de fase con ‹ ›):
  //   1) se agranda el sprite (spriteSize);
  //   2) se lo empuja hacia abajo (spriteShiftY) para recortar ESE piso extra
  //      por abajo en vez de la cabeza por arriba — así se "gana" ventana para
  //      mostrar más cabeza en vez de desperdiciarla en aire transparente.
  // Calibrado contra el arte real (mago/ninja/princesa, fase 1, idle +
  // interacción): ningún tipo clipea la cabeza, con margen de sobra.
  const spriteSize = Math.round(size * (viewPhase === 1 ? 1.5 : 1));
  const spriteShiftY = viewPhase === 1 ? Math.round(spriteSize * 0.2) : 0;
  // El recorte 0.82 corta el anillo mágico del mago fase 2. Solo el mago usa
  // el cuadrado entero; ninja y princesa se quedan en 0.82.
  const stageHeight = Math.round(size * (activeType === "mago" ? 1 : STAGE_CROP));

  // Progreso de la fase MIRADA: anteriores = completas, actual = parcial,
  // bloqueadas = 0.
  const phaseLo = PHASE_BOUNDS[viewPhase - 1] ?? 0;
  const phaseHi = PHASE_BOUNDS[viewPhase] ?? phaseLo;
  const phaseSpan = phaseHi - phaseLo;
  const phaseWithin = Math.max(0, Math.min(viewedWithin - phaseLo, phaseSpan));
  const phasePct = phaseSpan ? Math.round((phaseWithin / phaseSpan) * 100) : 0;

  // Puntos por gecko para la colección: cada cuadro con SU propio progreso.
  const progressByType = useMemo(() => {
    const map: Partial<Record<GeckoType, number>> = {};
    order.slice(0, unlocked).forEach((tp, i) => {
      map[tp] = Math.max(0, Math.min(GECKO_SPAN, view.points - i * GECKO_SPAN));
    });
    return map;
  }, [order, unlocked, view.points]);
  const collectionUnlocked = useMemo(() => order.slice(0, unlocked), [order, unlocked]);

  // Cambio de fase: flechas ‹ › y swipe horizontal sobre el gecko.
  const prevPhase = () => setViewPhase((p) => Math.max(1, p - 1));
  const nextPhase = () => setViewPhase((p) => Math.min(3, p + 1));
  const swipe = Gesture.Pan()
    .activeOffsetX([-16, 16])
    .failOffsetY([-14, 14])
    .onEnd((e) => {
      "worklet";
      if (e.translationX <= -40) runOnJS(nextPhase)();
      else if (e.translationX >= 40) runOnJS(prevPhase)();
    });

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
    () => geckoFrames(activeType, viewPhase, "idle", theme),
    [activeType, viewPhase, theme],
  );
  const interFrames = useMemo(
    () => geckoFrames(activeType, viewPhase, "inter", theme),
    [activeType, viewPhase, theme],
  );
  const showInter = canInteract && estado === "inter" && interFrames.length > 0;

  // ---- Huevo: estático (primer frame); tap → reproduce el "nest" una vez.
  const eggF = useMemo(() => eggFrames("nest"), []);
  const breakF = useMemo(() => eggFrames("break"), []); // ruptura (día 3, nace)
  const [eggPlaying, setEggPlaying] = useState(false);
  const [eggToken, setEggToken] = useState(0);

  const header =
    view.phase === "born"
      ? geckoName(activeType)
      : view.phase === "hatching"
        ? tr("habits.petZone.naciendo")
        : tr("habits.petZone.incubando");

  return (
    <View style={styles.zone}>
      {view.phase === "born" && (
        <Pressable
          onPress={() => setCollOpen(true)}
          hitSlop={8}
          style={styles.collBtn}
          accessibilityLabel={tr("habits.petZone.verGeckos")}
        >
          <LayoutGrid size={18} color={inkSoft ?? t.colors.textSoft} />
        </Pressable>
      )}
      <Text style={[styles.header, view.phase !== "born" && styles.headerLabel, ink ? { color: ink } : null]}>{header}</Text>

      {view.phase === "born" && activeType ? (
        <>
          <GestureDetector gesture={swipe}>
          <View
            style={styles.phaseNav}
            onLayout={(e) => onFeetY?.(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}
          >
            <Pressable
              onPress={prevPhase}
              disabled={viewPhase <= 1}
              hitSlop={10}
              style={styles.arrow}
              accessibilityLabel={tr("habits.petZone.faseAnterior")}
            >
              <ChevronLeft size={26} color={viewPhase <= 1 ? t.colors.border : (inkSoft ?? t.colors.textSoft)} />
            </Pressable>

            <Pressable
              onPress={() => canInteract && setEstado("inter")}
              accessibilityLabel={
                canInteract
                  ? tr("habits.petZone.interactuar", { name: geckoName(activeType) })
                  : tr("habits.petZone.faseBloqueada", { fase: viewPhase })
              }
              // Recorta el aire transparente del sprite. El mago usa el
              // cuadrado entero para no cortar el anillo de la interacción.
              style={{
                width: size,
                height: stageHeight,
                overflow: "hidden",
                alignItems: "center",
                justifyContent: "flex-end",
              }}
            >
              <GeckoPlayer
                key={`${theme}-${viewPhase}-${lockedView ? "lock" : "gecko"}`}
                frames={showInter ? interFrames : idleFrames}
                fps={showInter ? INTER_FPS : IDLE_FPS}
                loop={!showInter}
                onEnd={showInter ? () => setEstado("idle") : undefined}
                style={{
                  width: spriteSize,
                  height: spriteSize,
                  transform: [{ translateY: spriteShiftY }],
                }}
                tint={lockedView ? t.colors.surface2 : undefined}
              />
            </Pressable>

            <Pressable
              onPress={nextPhase}
              disabled={viewPhase >= 3}
              hitSlop={10}
              style={styles.arrow}
              accessibilityLabel={tr("habits.petZone.faseSiguiente")}
            >
              <ChevronRight size={26} color={viewPhase >= 3 ? t.colors.border : (inkSoft ?? t.colors.textSoft)} />
            </Pressable>
          </View>
          </GestureDetector>

          <Text style={[styles.phaseLabel, inkSoft ? { color: inkSoft } : null]}>
            {tr("habits.petZone.faseDeTotal", { fase: viewPhase })}
            {lockedView
              ? ` · ${tr("habits.petZone.bloqueada")}`
              : viewPhase === view.viewedPhase
                ? ` · ${tr("habits.petZone.actual")}`
                : ""}
          </Text>

          <View style={styles.streak}>
            <FlameIcon size={16} />
            <Text style={[styles.streakText, dark ? { color: "#ffd166" } : null]}>
              {tr("habits.petZone.diasEnRecallyah", { count: view.connStreak })}
            </Text>
          </View>

          <View style={styles.progress}>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${phasePct}%` }]} />
              <Text style={styles.progressText}>
                {tr("habits.petZone.puntos", { within: phaseWithin, span: phaseSpan })}
              </Text>
            </View>
          </View>
        </>
      ) : view.phase === "hatching" ? (
        <>
          <GeckoPlayer
            key="egg-break"
            frames={breakF.length ? breakF : eggF}
            fps={EGG_FPS}
            loop={false}
            style={{ width: eggSize, height: eggSize }}
          />
          <Text style={[styles.phaseLabel, inkSoft ? { color: inkSoft } : null]}>{tr("habits.petZone.rompiendoCascaron")}</Text>
        </>
      ) : (
        <>
          <Pressable
            onPress={() => {
              if (!eggF.length) return;
              setEggToken((n) => n + 1);
              setEggPlaying(true);
            }}
            accessibilityLabel={tr("habits.petZone.tocarHuevo")}
          >
            {eggPlaying ? (
              <GeckoPlayer
                key={`egg-${eggToken}`}
                frames={eggF}
                fps={EGG_FPS}
                loop={false}
                onEnd={() => setEggPlaying(false)}
                style={{ width: eggSize, height: eggSize }}
              />
            ) : (
              <Image
                source={eggF[0]}
                style={{ width: eggSize, height: eggSize }}
                resizeMode="contain"
                fadeDuration={0}
              />
            )}
          </Pressable>
          <Text style={[styles.phaseLabel, inkSoft ? { color: inkSoft } : null]}>
            {tr("habits.petZone.diaDeIncubacion", {
              dia: Math.min(view.incubated, INCUBATION_DAYS),
              total: INCUBATION_DAYS,
            })}
          </Text>
          <View style={styles.dots}>
            {Array.from({ length: INCUBATION_DAYS }, (_, i) => (
              <View key={i} style={[styles.dot, i < view.incubated && styles.dotOn]} />
            ))}
          </View>
        </>
      )}

      {view.phase === "born" && (
        <GeckoCollectionSheet
          open={collOpen}
          onClose={() => setCollOpen(false)}
          unlockedTypes={collectionUnlocked}
          progress={progressByType}
          selected={activeType}
          onSelect={(tp) => {
            setViewType(tp);
            setCollOpen(false);
          }}
          theme={theme}
        />
      )}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    // Oscar (16 oct): SIN caja — el gecko va directo sobre el fondo elegido.
    zone: {
      paddingTop: t.spacing.lg,
      paddingBottom: t.spacing.md,
      paddingHorizontal: t.spacing.lg,
      alignItems: "center",
      // Al mínimo de la escala (antes `xs`, la mitad de `sm`): seguía viéndose
      // aire de más entre la animación y su etiqueta de fase.
      gap: t.spacing.xxs,
      ...t.shadow.card,
    },
    collBtn: {
      position: "absolute",
      top: t.spacing.sm,
      right: t.spacing.sm,
      zIndex: 5,
      width: 34,
      height: 34,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    header: { fontSize: t.fontSize.brand, fontFamily: brandFonts.h800, color: t.colors.text },
    headerLabel: {
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.h700,
      color: t.colors.textSoft,
      textTransform: "uppercase",
      letterSpacing: t.letterSpacing.eyebrow,
    },
    phaseNav: { flexDirection: "row", alignItems: "center", gap: t.spacing.xs },
    arrow: { padding: 4 },
    phaseLabel: {
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body600,
      color: t.colors.textSoft,
      // El recorte del sprite (Pressable de arriba) deja un margen transparente
      // fijo bajo los pies del gecko/huevo (parte del propio arte, no un
      // padding nuestro) — sin este ajuste, ese aire se sumaba al `gap` de la
      // zona y el texto quedaba flotando lejos de la animación.
      marginTop: -8,
    },
    streak: { flexDirection: "row", alignItems: "center", gap: 6 },
    streakText: { fontSize: t.fontSize.body, fontFamily: brandFonts.h700, color: t.colors.streakText },
    progress: { alignSelf: "stretch", marginTop: t.spacing.sm },
    track: {
      height: 26,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surface2,
      overflow: "hidden",
      justifyContent: "center",
    },
    fill: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.accent,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.accentDeep,
    },
    progressText: {
      textAlign: "center",
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.body700,
      color: t.colors.text,
      textShadowColor: "rgba(0,0,0,0.35)",
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 2,
    },
    dots: { flexDirection: "row", gap: t.spacing.sm, marginTop: t.spacing.xs },
    dot: { width: 10, height: 10, borderRadius: t.radius.full, backgroundColor: t.colors.surface2 },
    dotOn: { backgroundColor: t.colors.accent },
  });
