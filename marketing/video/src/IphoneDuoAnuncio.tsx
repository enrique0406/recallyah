import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const BG = "#1c2223";
const FONT =
  "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', Arial, sans-serif";
const ORANGE = "#f6b441";
const CREAM = "#fff1df";
const MUTED = "#9fb0b4";

const RATE = 1.9; // la grabación (16 s) se condensa en ~8,4 s
const INTRO = 54; // 1,8 s
const DEV = 246; // 8,2 s
const END = 120; // 4 s
export const IPHONE_DUO_ANUNCIO_FRAMES = INTRO + DEV + END; // 420 = 14 s

const SRC_W = 1208;
const SRC_H = 1324;
const CROP = { x: 40, y: 230, w: 1130, h: 860 };

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ramp = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], clamp);
const ease = Easing.out(Easing.cubic);
const easeInOut = Easing.inOut(Easing.cubic);

// Palabra que entra con desenfoque y leve subida, estilo comercial.
const Word: React.FC<{ at: number; color?: string; children: React.ReactNode }> = ({
  at,
  color = CREAM,
  children,
}) => {
  const f = useCurrentFrame();
  const a = ramp(f, at, at + 12);
  return (
    <span
      style={{
        display: "inline-block",
        color,
        opacity: a,
        filter: `blur(${(1 - a) * 16}px)`,
        transform: `translateY(${(1 - ease(a)) * 24}px) scale(${0.96 + 0.04 * a})`,
        marginRight: "0.26em",
      }}
    >
      {children}
    </span>
  );
};

const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const out = ramp(f, INTRO - 12, INTRO);
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        opacity: 1 - out,
        transform: `scale(${1 + out * 0.05}) translateY(${out * -20}px)`,
        filter: `blur(${out * 8}px)`,
      }}
    >
      <div style={{ textAlign: "center", fontSize: 132, fontWeight: 800, letterSpacing: -4, lineHeight: 1.08 }}>
        <div>
          <Word at={2}>Se</Word>
          <Word at={6}>pliega.</Word>
          <Word at={16}>Se</Word>
          <Word at={20}>abre.</Word>
        </div>
        <div style={{ fontSize: 82, marginTop: 10 }}>
          <Word at={34} color={ORANGE}>
            Y tu app se adapta.
          </Word>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const CAPTIONS = [
  { from: 0, to: 74, tag: "PLEGADO", title: "Tu día, en la palma de tu mano." },
  { from: 74, to: 150, tag: "SEMI-ABIERTO", title: "Se despliega. Tu app se reacomoda sola." },
  { from: 150, to: DEV + 8, tag: "ABIERTO", title: "Todo de un vistazo." },
];

const Caption: React.FC = () => {
  const f = useCurrentFrame();
  const idx = Math.max(
    0,
    CAPTIONS.findIndex((c) => f >= c.from && f < c.to),
  );
  const c = CAPTIONS[idx];
  const a = ramp(f - c.from, 2, 16) * (1 - ramp(f, c.to - 8, c.to));
  return (
    <div
      style={{
        position: "absolute",
        top: 56,
        left: 0,
        right: 0,
        textAlign: "center",
        opacity: a,
        transform: `translateY(${(1 - ease(a)) * 20}px)`,
        filter: `blur(${(1 - a) * 6}px)`,
      }}
    >
      <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: 8, color: ORANGE }}>{c.tag}</div>
      <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: -2, color: CREAM, marginTop: 8 }}>
        {c.title}
      </div>
    </div>
  );
};

// Interpola un canal a través de varios keyframes con suavizado.
const kf = (f: number, frames: number[], values: number[]) =>
  interpolate(f, frames, values, { ...clamp, easing: easeInOut });

// Coreografía: el dispositivo (no la cámara) se mueve, gira y flota.
// Escala casi constante — la vida viene del movimiento, no del zoom.
const K = [0, 38, 110, 180, DEV];
const Dispositivo: React.FC = () => {
  const f = useCurrentFrame();
  const out = ramp(f, DEV - 4, DEV + 20);

  const x = kf(f, K, [760, 0, -70, 55, 0]);
  const y = kf(f, K, [60, 0, -16, 6, -6]) + Math.sin(f / 26) * 9;
  const rotY = kf(f, K, [42, -10, 12, -11, 0]) + Math.sin(f / 40) * 2;
  const rotZ = kf(f, K, [10, 0, -2, 2, 0]);
  const rotX = kf(f, K, [18, 2, -3, 3, 0]) + Math.sin(f / 48) * 1.2;
  const scale = kf(f, K, [0.74, 0.92, 0.95, 0.95, 0.96]) * (1 - out * 0.08);

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        perspective: 1700,
        opacity: ramp(f, 0, 12) * (1 - out * 0.85),
        filter: `blur(${out * 14}px)`,
      }}
    >
      <div
        style={{
          width: CROP.w,
          height: CROP.h,
          overflow: "hidden",
          position: "relative",
          transform: `translate(${x}px, ${y}px) scale(${scale}) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ}deg)`,
          transformOrigin: "50% 50%",
        }}
      >
        <OffthreadVideo
          src={staticFile("fold.mp4")}
          muted
          playbackRate={RATE}
          style={{ position: "absolute", left: -CROP.x, top: -CROP.y, width: SRC_W, height: SRC_H }}
        />
      </div>
    </AbsoluteFill>
  );
};

const Cierre: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = ramp(f, 0, 20);
  const gecko = spring({ frame: f - 6, fps, config: { damping: 13, stiffness: 95, mass: 0.9 } });
  const geckoFloat = Math.sin(f / 22) * 10;
  const pill = spring({ frame: f - 40, fps, config: { damping: 11, stiffness: 120 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <Img
        src={staticFile("gecko.png")}
        style={{
          position: "absolute",
          right: 130,
          bottom: -50 + geckoFloat,
          height: 860,
          opacity: ramp(f, 6, 24),
          transform: `translateY(${(1 - gecko) * 130}px) rotate(${(1 - gecko) * 7}deg)`,
          filter: "drop-shadow(0 30px 40px rgba(0,0,0,0.5))",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 170,
          top: 225,
          color: CREAM,
          opacity: a,
          transform: `translateY(${(1 - ease(a)) * 36}px)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Img src={staticFile("logo.png")} style={{ height: 92 }} />
          <div style={{ fontSize: 62, fontWeight: 800, letterSpacing: -2 }}>Recallyah</div>
          <div style={{ fontSize: 50, color: MUTED, fontWeight: 300 }}>×</div>
          <div style={{ fontSize: 62, fontWeight: 800, letterSpacing: -2 }}>iPhone Duo</div>
        </div>
        <div style={{ fontSize: 120, fontWeight: 800, letterSpacing: -4, lineHeight: 1.03, marginTop: 52 }}>
          Hecha para
          <br />
          <span style={{ color: ORANGE }}>doblarse.</span>
        </div>
        <div
          style={{
            marginTop: 52,
            display: "inline-block",
            padding: "22px 66px",
            borderRadius: 70,
            fontSize: 62,
            fontWeight: 800,
            color: "#2a1020",
            background: ORANGE,
            opacity: ramp(f, 40, 52),
            transform: `scale(${0.8 + 0.2 * pill})`,
            transformOrigin: "left center",
            boxShadow: `0 0 ${54 + Math.sin(f / 5) * 18}px rgba(246,180,65,0.55)`,
          }}
        >
          Próximamente
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const IphoneDuoAnuncio: React.FC = () => {
  const f = useCurrentFrame();
  const tagA = ramp(f, INTRO - 8, INTRO + 10) * (1 - ramp(f, INTRO + DEV - 10, INTRO + DEV + 6));
  // La viñeta respira con el ritmo del audio.
  const vig = 0.5 + 0.08 * Math.sin(f / 30);
  return (
    <AbsoluteFill style={{ background: BG, fontFamily: FONT, overflow: "hidden" }}>
      <Audio src={staticFile("soundtrack.wav")} />

      <Sequence durationInFrames={INTRO} layout="none">
        <Intro />
      </Sequence>
      <Sequence from={INTRO - 6} durationInFrames={DEV + 6 + 20} layout="none">
        <Dispositivo />
      </Sequence>
      <Sequence from={INTRO - 6} durationInFrames={DEV + 6} layout="none">
        <Caption />
      </Sequence>
      <Sequence from={INTRO + DEV} layout="none">
        <Cierre />
      </Sequence>

      <div
        style={{
          position: "absolute",
          left: 60,
          bottom: 40,
          fontSize: 20,
          letterSpacing: 5,
          fontWeight: 700,
          color: MUTED,
          opacity: tagA,
        }}
      >
        PRESENTADO POR <span style={{ color: ORANGE }}>RECALLYAH</span>
      </div>

      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at center, transparent 54%, rgba(0,0,0,${vig}) 100%)`,
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
