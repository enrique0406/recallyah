import { BarChartBig, CalendarRange, Files, Sprout, type LucideIcon } from "lucide-react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";

const APP_ICONS: LucideIcon[] = [Sprout, BarChartBig, Files, CalendarRange];

/** 50 fps. Cada icono dura 0.2 s (10 frames). El logo cierra el mismo zoom. */
export const FPS = 50;
export const DURATION = 120;
const ICON_SIZE = 86;
const LOGO_SIZE = 210;
const LOGO_AT = 70;

export const LogoIntro: React.FC = () => {
  const frame = useCurrentFrame();

  const zoom = interpolate(frame, [0, DURATION - 1], [2.6, 0.9], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  const logoStart = LOGO_AT;
  const toBlack = interpolate(frame, [logoStart - 1, logoStart + 2], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shade = Math.round(255 * (1 - toBlack));

  const logoLocal = frame - logoStart;
  const logoOpacity = interpolate(logoLocal, [-2, 3], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const logoZoom = interpolate(logoLocal, [0, DURATION - LOGO_AT], [1.38, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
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
          transform: `scale(${zoom})`,
        }}
      >
        {frame < LOGO_AT
          ? APP_ICONS.map((Icon, i) => {
              if (i !== Math.floor(frame / 10) % APP_ICONS.length) return null;
              return (
                <Icon
                  key={i}
                  size={ICON_SIZE}
                  color="#000000"
                  strokeWidth={2}
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    marginLeft: -ICON_SIZE / 2,
                    marginTop: -ICON_SIZE / 2,
                    opacity: 1 - toBlack,
                  }}
                />
              );
            })
          : null}
      </div>

      <div
        style={{
          position: "absolute",
          width: LOGO_SIZE,
          height: LOGO_SIZE,
          borderRadius: 48,
          overflow: "hidden",
          backgroundColor: "#ffffff",
          opacity: logoOpacity,
          transform: `scale(${logoZoom})`,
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
