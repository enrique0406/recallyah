import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";

/** El logo sube desde abajo y se acerca hacia el frente. */
export const RISE_FPS = 50;
export const RISE_DURATION = 90;
const LOGO_SIZE = 260;

export const LogoRise: React.FC = () => {
  const frame = useCurrentFrame();

  const progress = interpolate(frame, [0, 42], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const translateY = interpolate(progress, [0, 1], [720, 0]);
  const scale = interpolate(progress, [0, 1], [0.62, 1]);
  const opacity = interpolate(frame, [0, 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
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
          width: LOGO_SIZE,
          height: LOGO_SIZE,
          borderRadius: 58,
          overflow: "hidden",
          backgroundColor: "#ffffff",
          opacity,
          transform: `translateY(${translateY}px) scale(${scale})`,
          boxShadow: "0 28px 60px rgba(0, 0, 0, 0.45)",
        }}
      >
        <Img
          src={staticFile("logo.png")}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </div>
    </AbsoluteFill>
  );
};
