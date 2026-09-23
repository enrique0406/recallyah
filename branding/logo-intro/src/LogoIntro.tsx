import { BarChartBig, CalendarRange, Files, Sprout, type LucideIcon } from "lucide-react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";

const APP_ICONS: LucideIcon[] = [Sprout, BarChartBig, Files, CalendarRange];

/** Menos de 2s a 30 fps. El logo es el último paso del mismo zoom. */
export const DURATION = 48;
const ICON_SIZE = 86;
const LOGO_SIZE = 210;

export const LogoIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const steps = APP_ICONS.length + 1;
  const slot = DURATION / steps;

  const zoom = interpolate(frame, [0, DURATION - 1], [2.6, 0.9], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  const logoStart = APP_ICONS.length * slot;
  const toBlack = interpolate(frame, [logoStart - 2, logoStart + 4], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shade = Math.round(255 * (1 - toBlack));

  const logoLocal = frame - logoStart;
  const logoOpacity = interpolate(logoLocal, [-2, 3], [0, 1], {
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
          transform: `scale(${zoom})`,
        }}
      >
        {APP_ICONS.map((Icon, i) => {
          const local = frame - i * slot;
          const opacity = interpolate(local, [-2, 0, slot - 2, slot + 1], [0, 1, 1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          if (opacity <= 0.01 || toBlack > 0.85) return null;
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
                opacity: opacity * (1 - toBlack),
              }}
            />
          );
        })}

        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: LOGO_SIZE,
            height: LOGO_SIZE,
            marginLeft: -LOGO_SIZE / 2,
            marginTop: -LOGO_SIZE / 2,
            borderRadius: 48,
            overflow: "hidden",
            backgroundColor: "#ffffff",
            opacity: logoOpacity,
            boxShadow: "0 18px 40px rgba(0, 0, 0, 0.35)",
          }}
        >
          <Img
            src={staticFile("logo.png")}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};
