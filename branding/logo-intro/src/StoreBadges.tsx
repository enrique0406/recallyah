import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";

export const STORES_FPS = 50;
export const STORES_DURATION = 110;

const W = 680;
const H = 176;

const BadgeShell: React.FC<{ delay: number; children: React.ReactNode }> = ({ delay, children }) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [delay, delay + 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const translateY = interpolate(progress, [0, 1], [280, 0]);
  const scale = interpolate(progress, [0, 1], [0.72, 1]);
  const opacity = interpolate(frame, [delay, delay + 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div style={{ opacity, transform: `translateY(${translateY}px) scale(${scale})` }}>{children}</div>
  );
};

const pill: React.CSSProperties = {
  width: W,
  height: H,
  borderRadius: 22,
  backgroundColor: "#000000",
  display: "flex",
  alignItems: "center",
  gap: 22,
  padding: "0 34px",
  boxSizing: "border-box",
  color: "#ffffff",
};

const kicker: React.CSSProperties = {
  fontFamily: "Arial, Helvetica, sans-serif",
  fontSize: 22,
  letterSpacing: 0.6,
  lineHeight: 1,
};

const title: React.CSSProperties = {
  fontFamily: "Arial, Helvetica, sans-serif",
  fontSize: 54,
  fontWeight: 600,
  letterSpacing: -0.6,
  lineHeight: 1.05,
  marginTop: 6,
};

const AppleMark: React.FC = () => (
  <svg width="72" height="86" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#ffffff"
      d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"
    />
  </svg>
);

const PlayMark: React.FC = () => (
  <svg width="64" height="72" viewBox="0 0 48 52" aria-hidden="true">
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
      <div style={kicker}>{small}</div>
      <div style={title}>{big}</div>
    </div>
  </div>
);

export const StoreBadges: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#ffffff",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 28,
      }}
    >
      <BadgeShell delay={8}>
        <Rect mark={<AppleMark />} small="Disponible en el" big="App Store" />
      </BadgeShell>
      <BadgeShell delay={22}>
        <Rect mark={<PlayMark />} small="Disponible en" big="Google Play" />
      </BadgeShell>
    </AbsoluteFill>
  );
};
