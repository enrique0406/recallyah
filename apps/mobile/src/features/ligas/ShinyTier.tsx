import { useEffect, useId } from "react";
import Svg, { Defs, G, Image as SvgImage, LinearGradient, Mask, Rect, Stop } from "react-native-svg";
import Animated, { Easing, useAnimatedProps, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { tierIcon } from "./tierIcon";

// Insignia de liga con el MISMO brillo que las medallas (MedalIcon): una franja
// blanca en diagonal que la recorre una y otra vez (Oscar, 16 oct). La franja se
// recorta con la silueta de la insignia (assets/ligas/mask-*.png, blanco donde
// hay insignia) para que no se salga de la forma.

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/* eslint-disable @typescript-eslint/no-require-imports */
const MASKS: Record<number, number> = {
  1: require("../../../assets/ligas/mask-bronce.png"),
  2: require("../../../assets/ligas/mask-plata.png"),
  3: require("../../../assets/ligas/mask-oro.png"),
  4: require("../../../assets/ligas/mask-diamante.png"),
  5: require("../../../assets/ligas/mask-maestro.png"),
};
/* eslint-enable @typescript-eslint/no-require-imports */

export function ShinyTier({ tier, size }: { tier: number | null | undefined; size: number }) {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, "");
  const maskId = `tier-mask-${raw}`;
  const shineId = `tier-shine-${raw}`;
  const x = useSharedValue(-50);

  useEffect(() => {
    x.value = withRepeat(withTiming(150, { duration: 2600, easing: Easing.inOut(Easing.ease) }), -1);
  }, [x]);

  const bandProps = useAnimatedProps(() => ({ x: x.value }));
  const mask = MASKS[tier ?? 1] ?? MASKS[1];

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Defs>
        <Mask id={maskId} x="0" y="0" width="100" height="100" maskUnits="userSpaceOnUse">
          <SvgImage href={mask} x={0} y={0} width={100} height={100} preserveAspectRatio="xMidYMid meet" />
        </Mask>
        <LinearGradient id={shineId} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <Stop offset="0.5" stopColor="#ffffff" stopOpacity="0.85" />
          <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <SvgImage href={tierIcon(tier)} x={0} y={0} width={100} height={100} preserveAspectRatio="xMidYMid meet" />
      <G mask={`url(#${maskId})`}>
        <G rotation={45} origin="50, 50">
          <AnimatedRect y={-60} width={18} height={220} fill={`url(#${shineId})`} animatedProps={bandProps} />
        </G>
      </G>
    </Svg>
  );
}
