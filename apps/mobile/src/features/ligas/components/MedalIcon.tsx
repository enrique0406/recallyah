import { useEffect, useId } from "react";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

const AnimatedRect = Animated.createAnimatedComponent(Rect);

export type MedalPosition = 1 | 2 | 3;

const PALETTE: Record<
  MedalPosition,
  { ribbonL: string; ribbonR: string; outer: string; inner: string; star: string }
> = {
  1: {
    ribbonL: "#f0553e",
    ribbonR: "#d63c2b",
    outer: "#f6b93b",
    inner: "#fecd5a",
    star: "#e0902a",
  },
  2: {
    ribbonL: "#5b8def",
    ribbonR: "#3f6fd1",
    outer: "#c3c9d1",
    inner: "#dde1e6",
    star: "#a8afb9",
  },
  3: {
    ribbonL: "#4cad7a",
    ribbonR: "#369163",
    outer: "#d68a4c",
    inner: "#e6a877",
    star: "#b06a34",
  },
};

const RIBBON_L = "M32 4 C30 4 28 6 29 9 L38 40 L30 44 L20 10 C19 6 21 4 24 4 Z";
const RIBBON_R = "M52 4 C54 4 56 6 55 9 L46 40 L54 44 L64 10 C65 6 63 4 60 4 Z";
const STAR =
  "M42 49 L45.5 57 L54 57.5 L47.5 63 L49.5 71.5 L42 67 L34.5 71.5 L36.5 63 L30 57.5 L38.5 57 Z";

// Medalla del podio (oro / plata / bronce) con un barrido diagonal.
export function MedalIcon({ position, size }: { position: MedalPosition; size: number }) {
  const rawId = useId().replace(/:/g, "");
  const clipId = `medal-clip-${rawId}`;
  const shineId = `medal-shine-${rawId}`;
  const palette = PALETTE[position];
  const height = size;
  const width = Math.round((size * 84) / 100);
  const shineX = useSharedValue(-50);

  useEffect(() => {
    shineX.value = withRepeat(
      withTiming(140, { duration: 2600, easing: Easing.inOut(Easing.ease) }),
      -1,
    );
  }, [shineX]);

  const shineProps = useAnimatedProps(() => ({
    x: shineX.value,
  }));

  return (
    <Svg width={width} height={height} viewBox="0 0 84 100" accessible={false}>
      <Defs>
        <ClipPath id={clipId}>
          <Circle cx={42} cy={60} r={30} />
        </ClipPath>
        <LinearGradient id={shineId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <Stop offset="0.5" stopColor="#ffffff" stopOpacity="0.85" />
          <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Path d={RIBBON_L} fill={palette.ribbonL} />
      <Path d={RIBBON_R} fill={palette.ribbonR} />
      <Circle cx={42} cy={60} r={30} fill={palette.outer} />
      <Circle cx={42} cy={60} r={23} fill={palette.inner} />
      <Path d={STAR} fill={palette.star} />
      <G clipPath={`url(#${clipId})`}>
        <G rotation={45} origin="42, 60">
          <AnimatedRect
            y={-40}
            width={14}
            height={180}
            fill={`url(#${shineId})`}
            animatedProps={shineProps}
          />
        </G>
      </G>
    </Svg>
  );
}
