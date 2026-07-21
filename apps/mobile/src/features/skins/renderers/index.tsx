import { Fragment, useEffect, type ReactElement } from "react";
import { StyleSheet } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop as GStop,
} from "react-native-svg";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { hsl, angleToGradient } from "../derive";
import type { FixedSkin, Skin, TintableSkin } from "../types";

// Un renderer por skin: dibuja SOLO el fondo (el contenido —tag, contador, barra—
// lo pone CategoryCard encima, con colores legibles de resolveRoles). Todo llena
// el contenedor recortado del CategoryCard. Sin PNG: SVG + gradientes + reanimated.
//
// `animate` lo decide CategoryCard (reduce-motion / fuera de viewport / scroll
// activo → false = render estático). Los renderers estáticos lo ignoran.

export interface RendererProps {
  skin: Skin;
  hue: number;
  w: number;
  h: number;
  animate: boolean;
}

// Defs de un gradiente lineal por ángulo CSS + stops opacos.
function Grad({ id, angle, stops }: { id: string; angle: number; stops: { o: number; c: string }[] }) {
  const { start, end } = angleToGradient(angle);
  return (
    <Defs>
      <LinearGradient id={id} x1={start.x} y1={start.y} x2={end.x} y2={end.y}>
        {stops.map((s, i) => (
          <GStop key={i} offset={s.o} stopColor={s.c} />
        ))}
      </LinearGradient>
    </Defs>
  );
}

// ---------------------------------------------------------------- Libreta -----
function Libreta({ skin, hue, w, h }: RendererProps) {
  const s = (skin as TintableSkin).stops;
  const lines = [];
  for (let y = 13; y < h; y += 20) lines.push(y);
  const holeXs = 11;
  const holeYs = [h * 0.28, h * 0.5, h * 0.72];
  return (
    <Svg width={w} height={h}>
      <Rect x={0} y={0} width={w} height={h} fill={hsl(hue, s.paper)} />
      {lines.map((y, i) => (
        <Line key={i} x1={0} y1={y} x2={w} y2={y} stroke={hsl(hue, s.rule)} strokeWidth={1} />
      ))}
      <Line x1={30} y1={0} x2={30} y2={h} stroke={hsl(hue, s.margin)} strokeWidth={1.5} />
      {holeYs.map((y, i) => (
        <Circle key={i} cx={holeXs} cy={y} r={4} fill={hsl(hue, s.hole)} />
      ))}
    </Svg>
  );
}

// ---------------------------------------------------------------- Medalla -----
function Medalla({ skin, hue, w, h }: RendererProps) {
  const s = (skin as TintableSkin).stops;
  // Guilloché: dos familias de diagonales cruzadas (45° / −45°), 1px cada 8px.
  const diag = (sign: number, color: string) => {
    const out = [];
    const span = w + h;
    for (let d = -h; d < span; d += 8) {
      out.push(
        <Line
          key={`${sign}-${d}`}
          x1={d}
          y1={0}
          x2={d + sign * h}
          y2={h}
          stroke={color}
          strokeWidth={1}
        />,
      );
    }
    return out;
  };
  return (
    <Svg width={w} height={h}>
      <Grad id="med" angle={160} stops={[{ o: 0, c: hsl(hue, s.g1) }, { o: 0.6, c: hsl(hue, s.g2) }, { o: 1, c: hsl(hue, s.g3) }]} />
      <Rect x={0} y={0} width={w} height={h} fill="url(#med)" />
      <G>{diag(1, "rgba(255,255,255,0.14)")}</G>
      <G>{diag(-1, "rgba(0,0,0,0.09)")}</G>
      {/* Brillo: círculo grande desbordado arriba-izquierda. */}
      <Circle cx={0} cy={0} r={59} fill="rgba(255,255,255,0.17)" />
    </Svg>
  );
}

// ------------------------------------------------------------------- Neón -----
function Neon({ skin, hue, w, h }: RendererProps) {
  const s = (skin as TintableSkin).stops;
  const v = [];
  for (let x = 0; x < w; x += 17) v.push(x);
  const hz = [];
  for (let y = 0; y < h; y += 17) hz.push(y);
  return (
    <Svg width={w} height={h}>
      <Rect x={0} y={0} width={w} height={h} fill={hsl(hue, s.fondo)} />
      {v.map((x, i) => (
        <Line key={`v${i}`} x1={x} y1={0} x2={x} y2={h} stroke={hsl(hue, s.grid)} strokeWidth={1} />
      ))}
      {hz.map((y, i) => (
        <Line key={`h${i}`} x1={0} y1={y} x2={w} y2={y} stroke={hsl(hue, s.grid)} strokeWidth={1} />
      ))}
      <Circle cx={0} cy={h} r={67.5} fill={hsl(hue, s.glow)} />
    </Svg>
  );
}

// ------------------------------------------------------------ Constelación ----
function Star({ x, y, r, color, dur, delay, animate }: { x: number; y: number; r: number; color: string; dur: number; delay: number; animate: boolean }) {
  const o = useSharedValue(0.85);
  // Titileo: cada estrella con duración y delay DISTINTOS (si coinciden, parpadean
  // sincronizadas y se ve como bug de render, no como cielo).
  useEffect(() => {
    o.value = animate
      ? withDelay(delay, withRepeat(withTiming(1, { duration: dur, easing: Easing.inOut(Easing.ease) }), -1, true))
      : withTiming(0.85);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, dur, delay]);
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View
      style={[
        { position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: 999, backgroundColor: color },
        st,
      ]}
    />
  );
}

function Constelacion({ skin, hue, w, h, animate }: RendererProps) {
  const s = (skin as TintableSkin).stops;
  return (
    <>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Grad id="cst" angle={170} stops={[{ o: 0, c: hsl(hue, s.g1) }, { o: 0.55, c: hsl(hue, s.g2) }, { o: 1, c: hsl(hue, s.g3) }]} />
        <Rect x={0} y={0} width={w} height={h} fill="url(#cst)" />
        <Circle cx={w} cy={h} r={52.5} fill={hsl(hue, s.halo)} />
      </Svg>
      <Star x={w * 0.22} y={h * 0.3} r={1.5} color={hsl(hue, s.label)} dur={2400} delay={0} animate={animate} />
      <Star x={w * 0.7} y={h * 0.22} r={1.3} color="#ffffff" dur={3100} delay={400} animate={animate} />
      {/* Estrella con el acento cálido. */}
      <Star x={w * 0.55} y={h * 0.6} r={1.7} color={hsl(hue, s.star)} dur={2800} delay={900} animate={animate} />
    </>
  );
}

// -------------------------------------------------------------- Holográfico ---
function Holografico({ skin, w, h, animate }: RendererProps) {
  const p = (skin as FixedSkin).palette;
  const tx = useSharedValue(0);
  useEffect(() => {
    tx.value = animate ? withRepeat(withTiming(1, { duration: 6000, easing: Easing.linear }), -1, false) : withTiming(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, w]);
  // Foil doble ancho que se traslada de 0 a -w (loop): simula background-size 200%.
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(tx.value, [0, 1], [0, -w]) }] }));
  return (
    <Animated.View style={[{ position: "absolute", top: 0, left: 0, width: w * 2, height: h }, st]}>
      <Svg width={w * 2} height={h}>
        <Grad id="holo" angle={110} stops={[
          { o: 0, c: p.c1 }, { o: 0.25, c: p.c2 }, { o: 0.5, c: p.c3 }, { o: 0.75, c: p.c4 }, { o: 1, c: p.c5 },
        ]} />
        <Rect x={0} y={0} width={w * 2} height={h} fill="url(#holo)" />
      </Svg>
    </Animated.View>
  );
}

// ---------------------------------------------------------------- Kintsugi ----
function Kintsugi({ skin, w, h }: RendererProps) {
  const p = (skin as FixedSkin).palette;
  // Grieta en zigzag horizontal + 2 ramas. Doble trazo: oscuro grueso, claro fino
  // encima (eso le da volumen al oro; con un solo trazo es una raya amarilla).
  const midY = h * 0.5;
  const d = `M0,${midY - 6} L${w * 0.2},${midY + 8} L${w * 0.42},${midY - 10} L${w * 0.63},${midY + 6} L${w * 0.82},${midY - 8} L${w},${midY + 4}`;
  const branchA = `M${w * 0.42},${midY - 10} L${w * 0.5},${midY - 22}`;
  const branchB = `M${w * 0.63},${midY + 6} L${w * 0.7},${midY + 20}`;
  return (
    <Svg width={w} height={h}>
      <Grad id="kin" angle={150} stops={[{ o: 0, c: p.bg1 }, { o: 0.4, c: p.bg2 }, { o: 1, c: p.bg3 }]} />
      <Rect x={0} y={0} width={w} height={h} fill="url(#kin)" />
      {[branchA, branchB, d].map((path, i) => (
        <Fragment key={i}>
          <Path d={path} stroke={p.crackDark} strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Path d={path} stroke={p.crackLight} strokeWidth={1.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Fragment>
      ))}
    </Svg>
  );
}

// ------------------------------------------------------------------ Vitral ----
function Vitral({ skin, w, h }: RendererProps) {
  const p = (skin as FixedSkin).palette;
  // 6 polígonos irregulares en espacio 0–100 × 0–60, estirados con la tarjeta.
  const polys: { pts: string; c: string }[] = [
    { pts: "0,0 42,0 30,32 0,26", c: p.p1 },
    { pts: "42,0 100,0 100,22 58,30 30,32", c: p.p2 },
    { pts: "0,26 30,32 22,60 0,60", c: p.p4 },
    { pts: "30,32 58,30 52,60 22,60", c: p.p3 },
    { pts: "58,30 100,22 100,44 74,60 52,60", c: p.p6 },
    { pts: "100,44 100,60 74,60", c: p.p5 },
  ];
  return (
    <Svg width={w} height={h} viewBox="0 0 100 60" preserveAspectRatio="none">
      <Rect x={0} y={0} width={100} height={60} fill={p.base} />
      {polys.map((pl, i) => (
        <Polygon key={i} points={pl.pts} fill={pl.c} stroke={p.lead} strokeWidth={3.5} strokeLinejoin="round" />
      ))}
      {/* Brillo de vidrio: luz suave arriba-izquierda que baja a una sombra tenue,
          para dar profundidad al vidrio claro sin ensuciar el blanco y negro. */}
      <Defs>
        <LinearGradient id="vitLight" x1={0} y1={0} x2={0.7} y2={1}>
          <GStop offset={0} stopColor="rgba(255,255,255,0.5)" />
          <GStop offset={0.5} stopColor="rgba(255,255,255,0)" />
          <GStop offset={1} stopColor="rgba(0,0,0,0.08)" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={100} height={60} fill="url(#vitLight)" />
    </Svg>
  );
}

// ----------------------------------------------------------------- Titanio ----
function Titanio({ skin, w, h, animate }: RendererProps) {
  const p = (skin as FixedSkin).palette;
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = animate ? withRepeat(withTiming(1, { duration: 5200, easing: Easing.linear }), -1, false) : withTiming(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, w]);
  // Sheen diagonal suave que barre (el reflejo se mueve). Sin líneas de cepillado
  // (eran lo que se veía feo). El "metal" lo hace el reflejo vertical de fondo.
  const sweep = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(t.value, [0, 0.5, 1], [-w * 1.1, w * 2.4, w * 2.4]) },
      { skewX: "-14deg" },
    ],
  }));
  return (
    <>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        {/* Reflejo VERTICAL de cromo: claro arriba → brillo → línea de horizonte
            oscura al medio → claro abajo. Es el look de metal pulido. */}
        <Grad id="tit" angle={180} stops={[
          { o: 0, c: p.g1 }, { o: 0.42, c: p.g2 }, { o: 0.5, c: p.g3 },
          { o: 0.53, c: p.g4 }, { o: 0.7, c: p.g5 }, { o: 1, c: p.g6 },
        ]} />
        <Rect x={0} y={0} width={w} height={h} fill="url(#tit)" />
      </Svg>
      <Animated.View style={[{ position: "absolute", top: -h * 0.3, height: h * 1.6, width: 72 }, sweep]}>
        <Svg width={72} height={h * 1.6}>
          <Defs>
            <LinearGradient id="sw" x1={0} y1={0} x2={1} y2={0}>
              <GStop offset={0} stopColor="rgba(255,255,255,0)" />
              <GStop offset={0.5} stopColor="rgba(255,255,255,0.4)" />
              <GStop offset={1} stopColor="rgba(255,255,255,0)" />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={72} height={h * 1.6} fill="url(#sw)" />
        </Svg>
      </Animated.View>
    </>
  );
}

const RENDERERS: Record<string, (p: RendererProps) => ReactElement> = {
  libreta: Libreta,
  medalla: Medalla,
  neon: Neon,
  constelacion: Constelacion,
  holografico: Holografico,
  kintsugi: Kintsugi,
  vitral: Vitral,
  titanio: Titanio,
};

/** Fondo del skin, llenando el contenedor recortado del CategoryCard. */
export function SkinBackground(props: RendererProps) {
  const R = RENDERERS[props.skin.id];
  if (!R || props.w === 0 || props.h === 0) return null;
  return <R {...props} />;
}
