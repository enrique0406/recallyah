import { useEffect } from "react";
import { Dimensions, StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from "react-native-svg";

const { width: W, height: H } = Dimensions.get("window");

// Fondo de las pantallas de celebración (estilo Duolingo): degradado radial con
// rayos que giran despacio. Por defecto naranja (racha); `stops` lo recolorea.
export const NARANJA = ["#FFC83D", "#FF8A1F", "#D9480F", "#5C1A08"] as const;
export const CORAL = ["#FF9DB1", "#EF5A78", "#B8284A", "#4A0E22"] as const;
export const HIELO = ["#E3F6FF", "#74C8F7", "#2F7FD0", "#0D2B55"] as const;
export const GRIS = ["#7A7E8E", "#454856", "#272A34", "#0E0F14"] as const;
export const PURPURA = ["#D9B0FF", "#A25CDB", "#5E2A94", "#25103F"] as const;

export function CelebrationBackground({ stops = NARANJA, id = "celebracion-bg" }: { stops?: readonly [string, string, string, string]; id?: string }) {
  const rot = useSharedValue(0);
  useEffect(() => {
    rot.value = withRepeat(withTiming(360, { duration: 45000, easing: Easing.linear }), -1, false);
  }, [rot]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }] }));
  const S = Math.max(W, H) * 1.9;
  const R = S / 2;
  const N = 14;
  const rays = Array.from({ length: N }, (_, i) => {
    const a0 = (i * 2 * Math.PI) / N;
    const a1 = a0 + Math.PI / N;
    return `M${R},${R} L${R + R * Math.cos(a0)},${R + R * Math.sin(a0)} L${R + R * Math.cos(a1)},${R + R * Math.sin(a1)} Z`;
  });
  return (
    <>
      <Svg style={StyleSheet.absoluteFill} width={W} height={H}>
        <Defs>
          <RadialGradient id={id} cx={W / 2} cy={H * 0.42} r={Math.max(W, H) * 0.85} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={stops[0]} />
            <Stop offset="0.38" stopColor={stops[1]} />
            <Stop offset="0.75" stopColor={stops[2]} />
            <Stop offset="1" stopColor={stops[3]} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} fill={`url(#${id})`} />
      </Svg>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", width: S, height: S, left: (W - S) / 2, top: H * 0.42 - S / 2 }, spin]}>
        <Svg width={S} height={S}>
          {rays.map((d, i) => (
            <Path key={i} d={d} fill="#FFFFFF" opacity={0.11} />
          ))}
        </Svg>
      </Animated.View>
    </>
  );
}
