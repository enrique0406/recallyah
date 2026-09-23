import { BarChartBig, CalendarRange, Files, Sprout, type LucideIcon } from "lucide-react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const APP_ICONS: LucideIcon[] = [Sprout, BarChartBig, Files, CalendarRange];

const ZOOM_END = 96;
const ICON_SIZE = 86;

export const LogoIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Una sola curva de zoom. El icono cambia a mitad de camino, sin reiniciar la escala.
  const zoom = interpolate(frame, [0, ZOOM_END], [2.8, 0.72], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const slot = ZOOM_END / APP_ICONS.length;

  const toBlack = interpolate(frame, [ZOOM_END, ZOOM_END + 16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shade = Math.round(255 * (1 - toBlack));

  const logoIn = spring({
    frame: frame - (ZOOM_END + 10),
    fps,
    config: { damping: 16, stiffness: 90, mass: 0.7 },
  });
  const logoScale = interpolate(logoIn, [0, 1], [0.86, 1]);
  const logoOpacity = interpolate(frame, [ZOOM_END + 8, ZOOM_END + 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: `rgb(${shade}, ${shade}, ${shade})`,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          position: "relative",
          width: 0,
          height: 0,
          opacity: 1 - toBlack,
          transform: `scale(${zoom})`,
        }}
      >
        {APP_ICONS.map((Icon, i) => {
          const local = frame - i * slot;
          const opacity = interpolate(local, [-6, 0, slot - 6, slot], [0, 1, 1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          if (opacity <= 0.01) return null;
          return (
            <Icon
              key={i}
              size={ICON_SIZE}
              color="#000000"
              strokeWidth={2}
              style={{ position: "absolute", left: "50%", top: "50%", marginLeft: -ICON_SIZE / 2, marginTop: -ICON_SIZE / 2, opacity }}
            />
          );
        })}
      </div>

      <div
        style={{
          position: "absolute",
          width: 260,
          height: 260,
          borderRadius: 58,
          overflow: "hidden",
          backgroundColor: "#ffffff",
          opacity: logoOpacity,
          transform: `scale(${logoScale})`,
          boxShadow: "0 18px 40px rgba(0, 0, 0, 0.35)",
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
