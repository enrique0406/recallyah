import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";

export const STORES_FPS = 50;
export const STORES_DURATION = 110;

const BadgeShell: React.FC<{
  delay: number;
  children: React.ReactNode;
}> = ({ delay, children }) => {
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
    <div
      style={{
        opacity,
        transform: `translateY(${translateY}px) scale(${scale})`,
      }}
    >
      {children}
    </div>
  );
};

const PlayMark: React.FC = () => (
  <svg width="54" height="60" viewBox="0 0 54 60" aria-hidden="true">
    <path d="M4 4.5c0-3 3.2-4.8 5.8-3.3L50 27.2c2.6 1.5 2.6 5.1 0 6.6L9.8 58.8C7.2 60.3 4 58.5 4 55.5V4.5Z" fill="#34A853" />
    <path d="M4 4.5c0-3 3.2-4.8 5.8-3.3l16.4 9.4L4 32.2V4.5Z" fill="#4285F4" />
    <path d="M26.2 32.2 4 53.5v2c0 3 3.2 4.8 5.8 3.3L50 33.8c1-.6 1.6-1.5 1.8-2.4L26.2 32.2Z" fill="#FBBC04" />
    <path d="M26.2 28.8 51.8 29.6c-.2-1-.8-1.8-1.8-2.4L26.2 10.6 4 28.8h22.2Z" fill="#EA4335" />
  </svg>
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
        gap: 36,
      }}
    >
      <BadgeShell delay={8}>
        <Img
          src={staticFile("badge-app-store-es.png")}
          style={{ width: 640, height: 228, objectFit: "contain" }}
        />
      </BadgeShell>
      <BadgeShell delay={22}>
        <div
          style={{
            width: 640,
            height: 188,
            borderRadius: 28,
            backgroundColor: "#000000",
            display: "flex",
            alignItems: "center",
            gap: 22,
            padding: "0 36px",
            boxSizing: "border-box",
          }}
        >
          <PlayMark />
          <div style={{ color: "#ffffff", textAlign: "left" }}>
            <div style={{ fontFamily: "Arial, Helvetica, sans-serif", fontSize: 26, letterSpacing: 0.4 }}>
              Disponible en
            </div>
            <div
              style={{
                fontFamily: "Arial, Helvetica, sans-serif",
                fontSize: 52,
                fontWeight: 500,
                lineHeight: 1.05,
                marginTop: 2,
              }}
            >
              Google Play
            </div>
          </div>
        </div>
      </BadgeShell>
    </AbsoluteFill>
  );
};
