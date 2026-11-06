import {
  AbsoluteFill,
  Easing,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";

// Fondo igual al de la grabación de Device Hub para que el recorte no se note.
const BG = "#1c2223";
const FONT =
  "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', Arial, sans-serif";
const ORANGE = "#f6b441";
const CREAM = "#fff1df";
const MUTED = "#9fb0b4";

const FPS = 30;
const INTRO = 60; // título
const CLIP = 16 * FPS; // grabación real del simulador
const CIERRE_AT = 12.5; // segundo del clip donde entra el cierre

// Recorte de la grabación (1208x1324 px) alrededor del dispositivo.
const SRC_W = 1208;
const SRC_H = 1324;
const CROP = { x: 40, y: 230, w: 1130, h: 860 };
const SCALE = 0.94;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ramp = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], clamp);
const ease = Easing.out(Easing.cubic);

// Posturas del Duo según la línea de tiempo del clip (segundos del clip).
const POSTURES = [
  { key: "Plegado", from: 0, to: 4.6, text: "Pantalla exterior vertical. La app pasa a una barra de pestañas abajo." },
  { key: "Semi-abierto", from: 4.6, to: 9.0, text: "Al desplegar, la app se reacomoda sola: barra lateral y pantalla ancha." },
  { key: "Abierto", from: 9.0, to: 99, text: "Pantalla completa. Más espacio para tus rutinas, hábitos y notas." },
];

const Device: React.FC = () => (
  <div
    style={{
      position: "relative",
      width: CROP.w,
      height: CROP.h,
      overflow: "hidden",
      transform: `scale(${SCALE})`,
      transformOrigin: "top left",
    }}
  >
    <OffthreadVideo
      src={staticFile("fold.mp4")}
      muted
      style={{ position: "absolute", left: -CROP.x, top: -CROP.y, width: SRC_W, height: SRC_H }}
    />
  </div>
);

const Pill: React.FC<{ label: string; active: boolean }> = ({ label, active }) => (
  <div
    style={{
      padding: "12px 26px",
      borderRadius: 40,
      fontSize: 28,
      fontWeight: 700,
      color: active ? "#2a1020" : MUTED,
      background: active ? ORANGE : "rgba(255,255,255,0.07)",
      boxShadow: active ? "0 0 30px rgba(246,180,65,0.45)" : "none",
      transition: "none",
    }}
  >
    {label}
  </div>
);

const Posturas: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const current = POSTURES.findIndex((p) => t >= p.from && t < p.to);
  const idx = current === -1 ? 2 : current;
  const p = POSTURES[idx];
  const textIn = ramp(f - Math.round(p.from * FPS), 0, 12);
  return (
    <div style={{ color: CREAM }}>
      <div style={{ fontSize: 34, fontWeight: 700, color: ORANGE, marginBottom: 12 }}>Recallyah</div>
      <div style={{ fontSize: 76, fontWeight: 800, letterSpacing: -2.5, lineHeight: 1.05 }}>
        Una app,
        <br />
        tres posturas
      </div>
      <div style={{ display: "flex", gap: 12, marginTop: 40, flexWrap: "wrap" }}>
        {POSTURES.map((q, i) => (
          <Pill key={q.key} label={q.key} active={i === idx} />
        ))}
      </div>
      <div
        style={{
          marginTop: 36,
          fontSize: 34,
          lineHeight: 1.35,
          color: MUTED,
          maxWidth: 640,
          opacity: textIn,
          transform: `translateY(${(1 - textIn) * 14}px)`,
        }}
      >
        {p.text}
      </div>
    </div>
  );
};

const Cierre: React.FC = () => {
  const f = useCurrentFrame();
  const a = ramp(f, 0, 20);
  return (
    <div style={{ color: CREAM, opacity: a, transform: `translateX(${(1 - ease(a)) * 40}px)` }}>
      <div style={{ fontSize: 34, fontWeight: 700, color: ORANGE, marginBottom: 12 }}>Recallyah</div>
      <div style={{ fontSize: 112, fontWeight: 800, letterSpacing: -4, lineHeight: 1 }}>iPhone Duo</div>
      <div style={{ fontSize: 36, color: MUTED, marginTop: 22, maxWidth: 640, lineHeight: 1.3 }}>
        Se pliega. Se abre. Tu app se adapta.
      </div>
      <div
        style={{
          marginTop: 46,
          display: "inline-block",
          padding: "18px 46px",
          borderRadius: 60,
          fontSize: 46,
          fontWeight: 800,
          color: "#2a1020",
          background: ORANGE,
          boxShadow: `0 0 ${40 + Math.sin(f / 6) * 15}px rgba(246,180,65,0.55)`,
        }}
      >
        Próximamente
      </div>
    </div>
  );
};

export const IphoneDuo: React.FC = () => {
  const f = useCurrentFrame();
  const titleOpacity = ramp(f, 0, 14) * (1 - ramp(f, 44, INTRO));
  const deviceIn = ramp(f, INTRO - 10, INTRO + 14);

  return (
    <AbsoluteFill style={{ background: BG, fontFamily: FONT, overflow: "hidden" }}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: titleOpacity }}>
        <div style={{ textAlign: "center", color: CREAM }}>
          <div style={{ fontSize: 34, color: ORANGE, fontWeight: 700, letterSpacing: 8 }}>RECALLYAH EN EL</div>
          <div style={{ fontSize: 150, fontWeight: 800, letterSpacing: -5, lineHeight: 1.05 }}>iPhone Duo</div>
        </div>
      </AbsoluteFill>

      {/* dispositivo (grabación real del simulador) */}
      <div
        style={{
          position: "absolute",
          left: 30,
          top: 110,
          opacity: deviceIn,
          transform: `translateY(${(1 - ease(deviceIn)) * 30}px)`,
        }}
      >
        <Sequence from={INTRO} durationInFrames={CLIP} layout="none">
          <Device />
        </Sequence>
      </div>

      {/* panel de texto */}
      <div style={{ position: "absolute", left: 1130, top: 250, width: 720, opacity: deviceIn }}>
        <Sequence from={INTRO} durationInFrames={Math.round(CIERRE_AT * FPS)} layout="none">
          <Posturas />
        </Sequence>
        <Sequence from={INTRO + Math.round(CIERRE_AT * FPS)} layout="none">
          <Cierre />
        </Sequence>
      </div>
    </AbsoluteFill>
  );
};

export const IPHONE_DUO_FRAMES = INTRO + CLIP;
