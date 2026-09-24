import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";

/** Logo y, en el mismo video, los dos botones: suben desde abajo y se acercan. */
export const RISE_FPS = 50;
export const RISE_DURATION = 140;
const LOGO_SIZE = 240;

const rise = (frame: number, start: number) => {
  const progress = interpolate(frame, [start, start + 42], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  return {
    translateY: interpolate(progress, [0, 1], [720, 0]),
    scale: interpolate(progress, [0, 1], [0.62, 1]),
    opacity: interpolate(frame, [start, start + 10], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  };
};

const pill: React.CSSProperties = {
  width: 620,
  height: 148,
  borderRadius: 22,
  backgroundColor: "#ffffff",
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-start",
  gap: 22,
  padding: "0 36px",
  boxSizing: "border-box",
  color: "#000000",
};

const AppleMark: React.FC = () => (
  <svg width="42" height="50" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#000000"
      d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"
    />
  </svg>
);

const PlayMark: React.FC = () => (
  <svg width="40" height="44" viewBox="0 0 466 512" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M15.4 2.7C6.6 8 0 19.3 0 33.4v445.2c0 14 6.6 25.4 15.4 30.7l.2.1 249.4-249.4v-5.9L15.6 2.6z"
    />
    <path fill="#EA4335" d="m265 253.7 70.6-70.6L86.4 38.9c-8.8-5.1-18.8-5.6-27.4-1.8z" />
    <path fill="#FBBC04" d="M15 509.2c8.6 3.8 18.6 3.3 27.4-1.8l249.2-144.2-70.6-70.6z" />
    <path
      fill="#34A853"
      d="M447.8 228.5 377.1 187.7 301 263.8l76.1 76.1 71.1-41.1c16.3-9.4 16.3-24.8-.4-34.3z"
    />
  </svg>
);

const Rect: React.FC<{ mark: React.ReactNode; small: string; big: string }> = ({ mark, small, big }) => (
  <div style={pill}>
    {mark}
    <div>
      <div
        style={{
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: 26,
          fontWeight: 700,
          letterSpacing: 0.2,
          color: "#000000",
          whiteSpace: "nowrap",
        }}
      >
        {small}
      </div>
      <div
        style={{
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: 48,
          fontWeight: 700,
          letterSpacing: -0.4,
          lineHeight: 1.05,
          marginTop: 6,
          color: "#000000",
          whiteSpace: "nowrap",
        }}
      >
        {big}
      </div>
    </div>
  </div>
);

export const LogoRise: React.FC = () => {
  const frame = useCurrentFrame();
  const logo = rise(frame, 0);
  const buttons = rise(frame, 48);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#000000",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 48,
        }}
      >
        <div
          style={{
            width: LOGO_SIZE,
            height: LOGO_SIZE,
            borderRadius: 54,
            overflow: "hidden",
            backgroundColor: "#ffffff",
            opacity: logo.opacity,
            transform: `translateY(${logo.translateY}px) scale(${logo.scale})`,
          }}
        >
          <Img src={staticFile("logo.png")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 22,
            opacity: buttons.opacity,
            transform: `translateY(${buttons.translateY}px) scale(${buttons.scale})`,
          }}
        >
          <Rect mark={<AppleMark />} small="Disponible en el" big="App Store" />
          <Rect mark={<PlayMark />} small="Disponible en" big="Google Play" />
        </div>
      </div>
    </AbsoluteFill>
  );
};
