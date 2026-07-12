import { useEffect, useRef } from "react";
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";

const AnimatedImage = Animated.createAnimatedComponent(Image);

// Reproductor de frames (GeckoPlayer del web): cicla una lista de imágenes a
// `fps`. `loop` para el idle; sin loop reproduce una vez y llama `onEnd`.
//
// Anti-parpadeo: en vez de cambiar la `source` de UN Image (Android la
// re-decodifica y muestra un blanco entre frames), se montan TODOS los frames
// superpuestos y solo se alterna la opacidad del activo → ningún re-decode,
// cambio instantáneo. `fadeDuration=0` evita el fundido de carga inicial.
//
// PERF: el frame activo vive en un shared value de reanimated, NO en un useState.
// Antes, el gecko hacía 7-11 setState por segundo → otros tantos renders de React
// por segundo mientras la pantalla de Hábitos estuviera visible, compitiendo en el
// JS thread justo cuando el usuario palomea. Ahora el cambio de opacidad ocurre en
// el hilo de UI y React no re-renderiza nada.
export function GeckoPlayer({
  frames,
  fps,
  loop = true,
  onEnd,
  style,
  tint,
}: {
  frames: ImageSourcePropType[];
  fps: number;
  loop?: boolean;
  onEnd?: () => void;
  style?: StyleProp<ViewStyle>;
  tint?: string; // color de silueta (fases bloqueadas)
}) {
  const current = useSharedValue(0);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  useEffect(() => {
    current.value = 0;
    if (frames.length === 0) return;
    if (frames.length === 1) {
      if (!loop) {
        const to = setTimeout(() => onEndRef.current?.(), 0);
        return () => clearTimeout(to);
      }
      return;
    }
    const interval = Math.max(1, Math.round(1000 / fps));
    const id = setInterval(() => {
      const prev = current.value;
      current.value = loop
        ? (prev + 1) % frames.length
        : Math.min(prev + 1, frames.length - 1);
    }, interval);
    let endTo: ReturnType<typeof setTimeout> | undefined;
    if (!loop) {
      endTo = setTimeout(() => {
        clearInterval(id);
        onEndRef.current?.();
      }, interval * frames.length);
    }
    return () => {
      clearInterval(id);
      if (endTo) clearTimeout(endTo);
    };
  }, [frames, fps, loop, current]);

  return (
    <View style={style}>
      {frames.map((src, idx) => (
        <Frame key={idx} src={src} index={idx} current={current} tint={tint} />
      ))}
    </View>
  );
}

function Frame({
  src,
  index,
  current,
  tint,
}: {
  src: ImageSourcePropType;
  index: number;
  current: SharedValue<number>;
  tint?: string;
}) {
  const opacity = useAnimatedStyle(() => ({ opacity: current.value === index ? 1 : 0 }));
  return (
    <AnimatedImage
      source={src}
      style={[styles.frame, opacity, !!tint && { tintColor: tint }]}
      resizeMode="contain"
      fadeDuration={0}
    />
  );
}

const styles = StyleSheet.create({
  // Ancho/alto explícito (no solo absoluteFill): en Android la Image posicionada
  // absoluta sin tamaño no computa el `contain` y sale en blanco.
  frame: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
});
