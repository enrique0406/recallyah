import { useEffect, useMemo } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedReaction,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { useTranslation } from "react-i18next";
import { brandFonts } from "../../theme/fonts";
import { vibrar } from "../../lib/sound";
import { FrozenFlameIcon } from "../streak/FrozenFlameIcon";
import { ROULETTE_DECOR, type ChestKind, type Prize } from "./api";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const geckcoinImg = require("../../../assets/coins/geckcoin.png");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const gcoinImg = require("../../../assets/coins/gcoin.png");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const iaImg = require("../../../assets/chatbot-icon.png");

// Ruleta vertical (spec 8.3): panel translúcido con borde claro; cada fila con
// círculo blanco + ícono y el nombre en letra grande; la fila central resaltada
// (borde dorado grueso, brillo, flechas doradas); arriba y abajo se desvanecen.
// Gira y se detiene en el premio que SORTEÓ EL SERVIDOR.

const VISIBLE = 5;
const CENTER = Math.floor(VISIBLE / 2);
const SPIN_ROWS = 26; // filas que pasan antes del premio
const SPIN_MS = 2600;

export function usePrizeLabel(): (p: Prize) => string {
  const { t } = useTranslation();
  return (p) => {
    switch (p.type) {
      case "geckcoin":
      case "gcoin":
      case "xp":
        return t(`cofre.premio.${p.type}`, { n: p.amount });
      case "item":
        return t(`cofre.premio.${p.kind}`, { n: p.amount });
      case "fondo":
        return p.fondoId ? t(`general.fondos.${p.fondoId}`, { defaultValue: t("cofre.premio.fondo") }) : t("cofre.premio.fondo");
    }
  };
}

export function PrizeIcon({ prize, size }: { prize: Prize; size: number }) {
  const img = size * 0.72;
  let inner: React.ReactNode;
  if (prize.type === "geckcoin" || prize.type === "gcoin") {
    inner = <Image source={prize.type === "gcoin" ? gcoinImg : geckcoinImg} style={{ width: img, height: img }} />;
  } else if (prize.type === "xp") {
    inner = <Text style={[styles.xpIcon, { fontSize: size * 0.34 }]}>XP</Text>;
  } else if (prize.type === "fondo") {
    inner = (
      <Svg width={img} height={img} viewBox="0 0 24 24">
        <Rect x="2" y="4" width="20" height="16" rx="3" fill="#7EC8F2" />
        <Circle cx="16.5" cy="9" r="2.4" fill="#FFD166" />
        <Path d="M2 17 L8.5 9.5 L13 14.5 L16 11.5 L22 17.5 V17 Q22 20 19 20 H5 Q2 20 2 17Z" fill="#3E9D63" />
      </Svg>
    );
  } else if (prize.kind === "ia_extra") {
    inner = <Image source={iaImg} style={{ width: img, height: img, borderRadius: img / 2 }} />;
  } else if (prize.kind === "protector") {
    // La llama congelada de Oscar (Parte 11).
    inner = <FrozenFlameIcon size={size * 0.9} />;
  } else if (prize.kind.startsWith("pocion")) {
    inner = (
      <Svg width={img} height={img} viewBox="0 0 24 24">
        <Rect x="9.5" y="2" width="5" height="3" rx="1" fill="#8B5A2B" />
        <Path d="M10 5 H14 V9 L18.5 15.5 A5 5 0 0 1 14.5 22 H9.5 A5 5 0 0 1 5.5 15.5 L10 9Z" fill="#E9EEF5" />
        <Path d="M6.7 14 H17.3 L18.5 15.5 A5 5 0 0 1 14.5 22 H9.5 A5 5 0 0 1 5.5 15.5Z" fill="#E5384A" />
        <Circle cx="10" cy="17" r="1.2" fill="#fff" opacity={0.7} />
      </Svg>
    );
  } else {
    // Cupos: +1 rutina / hábito / evento.
    inner = <Text style={[styles.xpIcon, { fontSize: size * 0.36, color: "#2F8F5B" }]}>+</Text>;
  }
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>{inner}</View>
  );
}

function Row({
  prize,
  index,
  rowH,
  y,
  label,
}: {
  prize: Prize;
  index: number;
  rowH: number;
  y: SharedValue<number>;
  label: string;
}) {
  // Distancia (en filas) al centro: 0 = resaltada; se desvanece hacia los bordes.
  const style = useAnimatedStyle(() => {
    const d = Math.abs(index - CENTER + y.value / rowH);
    return {
      opacity: interpolate(d, [0, 1, 2, 3], [1, 0.75, 0.38, 0], "clamp"),
      transform: [{ scale: interpolate(d, [0, 1], [1.04, 0.94], "clamp") }],
    };
  });
  return (
    <Animated.View style={[styles.row, { height: rowH }, style]}>
      <PrizeIcon prize={prize} size={rowH * 0.66} />
      <Text style={[styles.label, { fontSize: Math.round(rowH * 0.36) }]} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </Animated.View>
  );
}

// Tics con un mínimo entre uno y otro: al principio pasan filas muy rápido.
let lastTic = 0;
function tic() {
  const now = Date.now();
  if (now - lastTic < 45) return;
  lastTic = now;
  vibrar("ruleta-tic"); // solo vibración, sin sonido (Oscar, 17 oct)
}

export function PrizeRoulette({
  kind,
  prize,
  width,
  onDone,
}: {
  kind: ChestKind;
  prize: Prize;
  width: number;
  onDone: () => void;
}) {
  const label = usePrizeLabel();
  const rowH = Math.round(Math.min(64, Math.max(50, width * 0.17)));
  const strip = useMemo(() => {
    const decor = ROULETTE_DECOR[kind];
    const off = Math.floor(Math.random() * decor.length);
    const rows: Prize[] = [];
    for (let i = 0; i < SPIN_ROWS + CENTER; i++) rows.push(decor[(i + off) % decor.length]);
    rows.push(prize);
    for (let i = 1; i <= CENTER; i++) rows.push(decor[(SPIN_ROWS + i + off) % decor.length]);
    return rows;
  }, [kind, prize]);

  const y = useSharedValue(0);
  const pulse = useSharedValue(1);
  // Al detenerse: vibración de éxito + un golpe fuerte, y el panel da un "pop".
  const terminar = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 140);
    onDone();
  };
  useEffect(() => {
    y.value = withTiming(-SPIN_ROWS * rowH, { duration: SPIN_MS, easing: Easing.out(Easing.cubic) }, (fin) => {
      if (fin) {
        pulse.value = withSequence(withTiming(1.06, { duration: 110 }), withSpring(1, { damping: 5, stiffness: 220 }));
        runOnJS(terminar)();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Un tic por cada fila que pasa (spec Parte 12).
  useAnimatedReaction(
    () => Math.floor(-y.value / rowH + 0.5),
    (row, prev) => {
      if (prev !== null && row !== prev) runOnJS(tic)();
    },
  );
  const stripStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  return (
    <Animated.View style={[{ width, alignSelf: "center" }, pulseStyle]}>
      <View style={[styles.panel, { height: rowH * VISIBLE + 16 }]}>
        <View style={[styles.window, { height: rowH * VISIBLE }]}>
          <Animated.View style={stripStyle}>
            {strip.map((p, i) => (
              <Row key={i} prize={p} index={i} rowH={rowH} y={y} label={label(p)} />
            ))}
          </Animated.View>
        </View>
      </View>
      {/* Fila central: borde dorado grueso, brillo y fondo más claro. */}
      <View pointerEvents="none" style={[styles.center, { top: 10 + CENTER * rowH - 2, height: rowH + 4 }]} />
      <Arrow side="left" top={10 + CENTER * rowH + rowH / 2} />
      <Arrow side="right" top={10 + CENTER * rowH + rowH / 2} />
    </Animated.View>
  );
}

function Arrow({ side, top }: { side: "left" | "right"; top: number }) {
  return (
    <View pointerEvents="none" style={[styles.arrow, { top: top - 11 }, side === "left" ? { left: -12 } : { right: -12 }]}>
      <Svg width={14} height={22} viewBox="0 0 14 22">
        <Path d={side === "left" ? "M0 0 L14 11 L0 22Z" : "M14 0 L0 11 L14 22Z"} fill="#FFD166" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 24,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.55)",
    backgroundColor: "rgba(255,255,255,0.16)",
    paddingVertical: 8,
    overflow: "hidden",
  },
  window: { overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 22 },
  circle: { backgroundColor: "#fff", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  label: { flex: 1, color: "#fff", fontFamily: brandFonts.h800 },
  xpIcon: { fontFamily: brandFonts.h800, color: "#7A3FD1" },
  center: {
    position: "absolute",
    left: 10,
    right: 10,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: "#FFD166",
    backgroundColor: "rgba(255,255,255,0.14)",
    shadowColor: "#FFD166",
    shadowOpacity: 0.8,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  arrow: { position: "absolute" },
});
