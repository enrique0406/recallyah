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
  width: 430,
  height: 124,
  borderRadius: 16,
  backgroundColor: "#111111",
  border: "1px solid rgba(255,255,255,0.14)",
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "0 16px",
  boxSizing: "border-box",
  color: "#ffffff",
};

const AppleMark: React.FC = () => (
  <svg width="42" height="50" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#ffffff"
      d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"
    />
  </svg>
);

const PlayMark: React.FC = () => (
  <svg width="40" height="46" viewBox="0 0 48 52" aria-hidden="true">
    <path fill="#34A853" d="M4 46.5V5.5L28 26 4 46.5Z" />
    <path fill="#4285F4" d="M4 5.5 20.5 15 4 26V5.5Z" />
    <path fill="#FBBC04" d="M4 26v20.5L20.5 37 4 26Z" />
    <path fill="#EA4335" d="M20.5 15 44 28.2c1.6.9 1.6 3.2 0 4.1L20.5 37 4 26l16.5-11Z" />
  </svg>
);

const Rect: React.FC<{ mark: React.ReactNode; small: string; big: string }> = ({ mark, small, big }) => (
  <div style={pill}>
    {mark}
    <div>
      <div style={{ fontFamily: "Arial, Helvetica, sans-serif", fontSize: 14, letterSpacing: 0.4 }}>{small}</div>
      <div
        style={{
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: 30,
          fontWeight: 600,
          letterSpacing: -0.4,
          lineHeight: 1.05,
          marginTop: 4,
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
  const lift = interpolate(frame, [48, 90], [0, -150], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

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
          transform: `translateY(${lift}px)`,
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
            flexDirection: "row",
            gap: 20,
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
