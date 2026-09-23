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

const SLOT = 26;
const ICON_SIZE = 92;

const APP_ICONS: LucideIcon[] = [Sprout, BarChartBig, Files, CalendarRange];

/** Entra grande y se achica (zoom out) hasta el tamaño chico. */
const ZoomIcon: React.FC<{ Icon: LucideIcon; start: number }> = ({ Icon, start }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - start;
  if (local < -2 || local > SLOT + 6) return null;

  const settle = spring({
    frame: local,
    fps,
    config: { damping: 16, stiffness: 90, mass: 0.7 },
  });
  const scale = interpolate(settle, [0, 1], [2.6, 1]);
  const leave = interpolate(local, [SLOT - 6, SLOT + 4], [1, 0.35], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = interpolate(local, [0, 4, SLOT - 5, SLOT + 3], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <Icon
      size={ICON_SIZE}
      color="#000000"
      strokeWidth={2}
      style={{
        position: "absolute",
        opacity,
        transform: `scale(${scale * leave})`,
      }}
    />
  );
};

export const LogoIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logoStart = APP_ICONS.length * SLOT;

  const settle = spring({
    frame: frame - logoStart,
    fps,
    config: { damping: 16, stiffness: 80, mass: 0.75 },
  });
  const scale = interpolate(settle, [0, 1], [2.4, 1]);
  const opacity = interpolate(frame, [logoStart, logoStart + 6], [0, 1], {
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
      <div
        style={{
          width: 260,
          height: 260,
          borderRadius: 58,
          overflow: "hidden",
          backgroundColor: "#ffffff",
          opacity,
          transform: `scale(${scale})`,
          boxShadow: "0 18px 40px rgba(34, 51, 74, 0.16)",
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
