import {
  AbsoluteFill,
  Easing,
  Freeze,
  Img,
  OffthreadVideo,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";

const BG = "#1c2223";
const FONT =
  "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', Arial, sans-serif";
const ORANGE = "#f6b441";
const CREAM = "#fff1df";
const MUTED = "#9fb0b4";

const RATE = 2; // la grabación (16 s) se reproduce al doble de velocidad
const TOUR = 240; // 8 s de recorrido
const OUTRO = 60; // 2 s de cierre
export const IPHONE_DUO_TOUR_FRAMES = TOUR + OUTRO;

// Recorte de la grabación (1208x1324 px) alrededor del dispositivo.
const SRC_W = 1208;
const SRC_H = 1324;
const CROP = { x: 40, y: 230, w: 1130, h: 860 };
const DEV_LEFT = (1920 - CROP.w) / 2;
const DEV_TOP = (1080 - CROP.h) / 2;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ramp = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], clamp);
const ease = Easing.out(Easing.cubic);

// Cámara: zoom (s) y punto de interés (x, y) en coordenadas del lienzo 1920x1080.
const KEYS = [
  { f: 0, s: 1.0, x: 943, y: 540 }, // vista general, plegado
  { f: 20, s: 2.0, x: 850, y: 260 }, // encabezado "Hoy"
  { f: 45, s: 2.0, x: 900, y: 560 }, // lista de hábitos
  { f: 68, s: 2.1, x: 906, y: 790 }, // barra de pestañas
  { f: 100, s: 1.15, x: 943, y: 540 }, // se despliega
  { f: 135, s: 1.7, x: 700, y: 400 }, // barra lateral
  { f: 165, s: 1.9, x: 930, y: 320 }, // calendario
  { f: 200, s: 1.8, x: 930, y: 600 }, // lista ancha
  { f: 222, s: 1.8, x: 1200, y: 660 }, // botón +
  { f: 240, s: 1.1, x: 943, y: 540 }, // vista general, abierto
  { f: 300, s: 0.85, x: 943, y: 540 }, // se aleja para el cierre
];

// Catmull-Rom entre keyframes: la cámara no se detiene en cada punto.
const cr = (p0: number, p1: number, p2: number, p3: number, t: number) =>
  0.5 *
  (2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);

const camera = (f: number) => {
  let i = KEYS.length - 2;
  for (let k = 0; k < KEYS.length - 1; k++) {
    if (f < KEYS[k + 1].f) {
      i = k;
      break;
    }
  }
  const a = KEYS[Math.max(i - 1, 0)];
  const b = KEYS[i];
  const c = KEYS[i + 1];
  const d = KEYS[Math.min(i + 2, KEYS.length - 1)];
  const t = Math.min(Math.max((f - b.f) / (c.f - b.f), 0), 1);
  return {
    s: cr(a.s, b.s, c.s, d.s, t),
    x: cr(a.x, b.x, c.x, d.x, t),
    y: cr(a.y, b.y, c.y, d.y, t),
  };
};

const POSTURES = [
  { label: "Plegado", from: 0, to: 69 },
  { label: "Semi-abierto", from: 69, to: 135 },
  { label: "Abierto", from: 135, to: TOUR },
];

const Label: React.FC = () => {
  const f = useCurrentFrame();
  const idx = Math.max(
    0,
    POSTURES.findIndex((p) => f >= p.from && f < p.to),
  );
  const p = POSTURES[idx];
  const a = ramp(f - p.from, 0, 8) * (1 - ramp(f, TOUR - 6, TOUR));
  return (
    <div
      style={{
        position: "absolute",
        left: 70,
        top: 60,
        display: "flex",
        alignItems: "center",
        gap: 18,
        opacity: a,
        transform: `translateY(${(1 - a) * 10}px)`,
      }}
    >
      <div style={{ fontSize: 34, fontWeight: 800, color: ORANGE }}>Recallyah</div>
      <div
        style={{
          padding: "10px 24px",
          borderRadius: 40,
          fontSize: 28,
          fontWeight: 700,
          color: "#2a1020",
          background: ORANGE,
        }}
      >
        {p.label}
      </div>
    </div>
  );
};

const Proximamente: React.FC = () => {
  const f = useCurrentFrame() - TOUR;
  const a = ramp(f, 0, 18);
  const pill = ramp(f, 14, 32);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          textAlign: "center",
          color: CREAM,
          opacity: a,
          transform: `translateY(${(1 - ease(a)) * 40}px)`,
        }}
      >
        <Img src={staticFile("logo.png")} style={{ height: 120, marginBottom: 18 }} />
        <div style={{ fontSize: 34, fontWeight: 700, color: ORANGE, letterSpacing: 8 }}>
          RECALLYAH EN EL
        </div>
        <div style={{ fontSize: 150, fontWeight: 800, letterSpacing: -5, lineHeight: 1.05 }}>
          iPhone Duo
        </div>
        <div style={{ fontSize: 36, color: MUTED, marginTop: 14 }}>
          Se pliega. Se abre. Tu app se adapta.
        </div>
        <div
          style={{
            marginTop: 44,
            display: "inline-block",
            padding: "20px 64px",
            borderRadius: 70,
            fontSize: 64,
            fontWeight: 800,
            color: "#2a1020",
            background: ORANGE,
            opacity: pill,
            transform: `scale(${0.92 + 0.08 * ease(pill)})`,
            boxShadow: `0 0 ${50 + Math.sin(f / 6) * 18}px rgba(246,180,65,0.55)`,
          }}
        >
          Próximamente
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const IphoneDuoTour: React.FC = () => {
  const f = useCurrentFrame();
  const { s, x, y } = camera(f);
  const intro = ramp(f, 0, 12);
  const out = ramp(f, TOUR, TOUR + 18);
  const lastClipFrame = Math.floor((16 * 30) / RATE) - 1;

  return (
    <AbsoluteFill style={{ background: BG, fontFamily: FONT, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          opacity: intro * (1 - 0.82 * out),
          filter: `blur(${out * 10}px)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 1920,
            height: 1080,
            transformOrigin: "0 0",
            transform: `translate(${960 - s * x}px, ${540 - s * y}px) scale(${s})`,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: DEV_LEFT,
              top: DEV_TOP,
              width: CROP.w,
              height: CROP.h,
              overflow: "hidden",
            }}
          >
            <Freeze frame={lastClipFrame} active={f >= lastClipFrame}>
              <OffthreadVideo
                src={staticFile("fold.mp4")}
                muted
                playbackRate={RATE}
                style={{
                  position: "absolute",
                  left: -CROP.x,
                  top: -CROP.y,
                  width: SRC_W,
                  height: SRC_H,
                }}
              />
            </Freeze>
          </div>
        </div>
      </AbsoluteFill>
      <Label />
      <Proximamente />
    </AbsoluteFill>
  );
};
