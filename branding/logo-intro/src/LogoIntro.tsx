import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/** Intro limpia: el PNG real de la app (`frontend/public/logo.png`) sobre blanco. */
export const LogoIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 80, mass: 0.7 },
  });
  const scale = interpolate(enter, [0, 1], [0.82, 1]);
  const opacity = interpolate(frame, [0, 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const float = Math.sin((frame / fps) * Math.PI * 0.7) * 6;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#ffffff",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Img
        src={staticFile("logo.png")}
        style={{
          width: 520,
          height: 520,
          opacity,
          transform: `translateY(${float}px) scale(${scale})`,
          filter: "drop-shadow(0 22px 48px rgba(34, 51, 74, 0.14))",
        }}
      />
    </AbsoluteFill>
  );
};
