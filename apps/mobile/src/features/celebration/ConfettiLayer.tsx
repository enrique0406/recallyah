import { useEffect } from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { CONFETTI_MS, useConfetti, type Punto } from "./confetti";

const { width: SW, height: SH } = Dimensions.get("window");

// Paleta de marca + un par de festivos, para que el confeti se sienta de la app.
const COLORES = ["#ef5a78", "#E8A33D", "#7C46C0", "#2ea06e", "#3aa0dc", "#f2c94c", "#FDF7EC"];

// Cada pieza sale del origen en abanico hacia ARRIBA (estallido de popper) y
// luego cae fuera de pantalla con la gravedad, girando y apagándose al final.
// Dos fases con el mismo espíritu que el vuelo de monedas.
function Pieza({ origen, indice, total }: { origen: Punto | null; indice: number; total: number }) {
  const ox = origen?.x ?? SW / 2;
  const oy = origen?.y ?? SH * 0.34;

  // Abanico hacia arriba: base -90° repartida en el ancho ± ruido.
  const ang = -Math.PI / 2 + (indice / total - 0.5) * (Math.PI * 0.9) + (Math.random() - 0.5) * 0.3;
  const vel = 120 + Math.random() * 170;
  const peakX = ox + Math.cos(ang) * vel;
  const peakY = oy + Math.sin(ang) * vel; // sin(-90°) = -1 → sube
  const landX = peakX + (Math.random() - 0.5) * 140;
  const landY = SH + 60; // cae fuera de la pantalla

  const color = COLORES[indice % COLORES.length];
  const w = 8 + Math.random() * 6;
  const h = 12 + Math.random() * 8;
  const redondo = Math.random() < 0.25;
  const giro = (Math.random() < 0.5 ? 1 : -1) * (360 + Math.random() * 720);

  const x = useSharedValue(ox);
  const y = useSharedValue(oy);
  const rot = useSharedValue(0);
  const op = useSharedValue(0);

  useEffect(() => {
    const delay = Math.random() * 90;
    const f1 = { duration: CONFETTI_MS * 0.28, easing: Easing.out(Easing.quad) };
    const f2 = { duration: CONFETTI_MS * 0.72, easing: Easing.in(Easing.quad) }; // acelera al caer
    x.value = withDelay(delay, withSequence(withTiming(peakX, f1), withTiming(landX, f2)));
    y.value = withDelay(delay, withSequence(withTiming(peakY, f1), withTiming(landY, f2)));
    rot.value = withDelay(delay, withTiming(giro, { duration: CONFETTI_MS, easing: Easing.linear }));
    // Aparece de golpe, aguanta, y se apaga sobre el final de la caída.
    op.value = withDelay(
      delay,
      withSequence(
        withTiming(1, { duration: CONFETTI_MS * 0.06 }),
        withTiming(1, { duration: CONFETTI_MS * 0.7 }),
        withTiming(0, { duration: CONFETTI_MS * 0.24 }),
      ),
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: op.value,
    transform: [
      { translateX: x.value - w / 2 },
      { translateY: y.value - h / 2 },
      { rotate: `${rot.value}deg` },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: "absolute", left: 0, top: 0, width: w, height: h, backgroundColor: color, borderRadius: redondo ? w : 2 },
        style,
      ]}
    />
  );
}

// Capa del confeti. Se monta UNA vez, arriba del todo, y no intercepta toques.
// Va en el layout de tabs junto al HUD y la capa de monedas.
export function ConfettiLayer() {
  const rafagas = useConfetti((s) => s.rafagas);
  if (rafagas.length === 0) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {rafagas.map((r) =>
        Array.from({ length: r.piezas }, (_, i) => (
          <Pieza key={`${r.id}-${i}`} origen={r.origen} indice={i} total={r.piezas} />
        )),
      )}
    </View>
  );
}
