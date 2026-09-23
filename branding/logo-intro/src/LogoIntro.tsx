import { BarChartBig, CalendarRange, Files, Sprout, type LucideIcon } from "lucide-react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const INK = "#22334a";
const SLOT = 24;

const APP_ICONS: LucideIcon[] = [Sprout, BarChartBig, Files, CalendarRange];

/** Zoom-in de un icono de la app. Sale acercándose cuando entra el siguiente. */
const ZoomIcon: React.FC<{ Icon: LucideIcon; start: number }> = ({ Icon, start }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - start;
  if (local < -2 || local > SLOT + 8) return null;

  const enter = spring({
    frame: local,
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.6 },
  });
  const scale = interpolate(enter, [0, 1], [0.35, 1]);
  const push = interpolate(local, [SLOT - 8, SLOT + 4], [1, 1.85], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = interpolate(local, [0, 5, SLOT - 4, SLOT + 4], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <Icon
      size={168}
      color={INK}
      strokeWidth={1.75}
      style={{
        position: "absolute",
        opacity,
        transform: `scale(${scale * push})`,
      }}
    />
  );
};

export const LogoIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logoStart = APP_ICONS.length * SLOT;

  const enter = spring({
    frame: frame - logoStart,
    fps,
    config: { damping: 15, stiffness: 90, mass: 0.7 },
  });
  const scale = interpolate(enter, [0, 1], [0.28, 1]);
  const opacity = interpolate(frame, [logoStart, logoStart + 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#e7e2d6",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {APP_ICONS.map((Icon, i) => (
        <ZoomIcon key={i} Icon={Icon} start={i * SLOT} />
      ))}
      <Img
        src={staticFile("app-icon.png")}
        style={{
          width: 220,
          height: 220,
          objectFit: "contain",
          opacity,
          transform: `scale(${scale})`,
          filter: "drop-shadow(0 18px 36px rgba(34, 51, 74, 0.18))",
        }}
      />
    </AbsoluteFill>
  );
};
