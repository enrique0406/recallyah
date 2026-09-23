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

const APP_ICONS: LucideIcon[] = [Sprout, BarChartBig, Files, CalendarRange];

/** Un solo zoom de grande a chico. Cada icono es una capa que se cruza en el camino. */
const ZOOM_END = 102;
const DEPTH = 3.4;
const ICON_SIZE = 88;

export const LogoIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Un solo zoom, de grande a chico. La primera capa es la más cercana.
  const zoom = interpolate(frame, [0, ZOOM_END], [DEPTH ** APP_ICONS.length, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const toBlack = interpolate(frame, [ZOOM_END, ZOOM_END + 16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const background = `rgb(${Math.round(255 * (1 - toBlack))}, ${Math.round(255 * (1 - toBlack))}, ${Math.round(255 * (1 - toBlack))})`;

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
        backgroundColor: background,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {APP_ICONS.map((Icon, i) => {
        const depth = DEPTH ** (APP_ICONS.length - 1 - i);
        const scale = zoom / depth;
        const opacity =
          toBlack > 0
            ? 0
            : interpolate(scale, [0.32, 0.7, 1.7, 2.6], [0, 1, 1, 0], {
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
            style={{
              position: "absolute",
              opacity,
              transform: `scale(${scale})`,
            }}
          />
        );
      })}

      <div
        style={{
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
