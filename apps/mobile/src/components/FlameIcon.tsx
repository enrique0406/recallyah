import { useEffect } from "react";
import Svg, { G, Path } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

const AnimatedG = Animated.createAnimatedComponent(G);

const OUTER =
  "M12,23c-4.4,0-8-3.6-8-8c0-3.2,2-5.8,4-8c0.5,2,1.5,3,2.5,3c-0.5-3,1-6,3.5-7.5c-0.5,2,0,4,1.5,5.5c2,2,4.5,4,4.5,7C20,19.4,16.4,23,12,23z";
const INNER =
  "M12,21c-2.5,0-4.5-2-4.5-4.5c0-1.6,0.9-2.9,1.8-4c0.3,1.1,1,1.6,1.6,1.4c-0.5-1.6,0.2-3.1,1.5-3.9c-0.2,1,0.1,1.9,0.8,2.6c1,1,2.3,2,2.3,3.9C15.5,19,14,21,12,21z";

// Llama de racha/multiplicador. El pulso crece desde la base (12, 23).
export function FlameIcon({ size }: { size: number }) {
  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 750, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 750, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
    );
  }, [pulse]);

  const animatedProps = useAnimatedProps(() => ({
    scale: pulse.value,
  }));

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <AnimatedG originX={12} originY={23} animatedProps={animatedProps}>
        <Path d={OUTER} fill="#ff9600" />
        <Path d={INNER} fill="#e8720c" />
      </AnimatedG>
    </Svg>
  );
}
