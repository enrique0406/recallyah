import { useEffect, useRef, useState } from "react";
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from "react-native";

// Reproductor de frames (GeckoPlayer del web): cicla una lista de imágenes a
// `fps`. `loop` para el idle; sin loop reproduce una vez y llama `onEnd`.
//
// Anti-parpadeo: en vez de cambiar la `source` de UN Image (Android la
// re-decodifica y muestra un blanco entre frames), se montan TODOS los frames
// superpuestos y solo se alterna la opacidad del activo → ningún re-decode,
// cambio instantáneo. `fadeDuration=0` evita el fundido de carga inicial.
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
  const [i, setI] = useState(0);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  useEffect(() => {
    setI(0);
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
      setI((prev) => (loop ? (prev + 1) % frames.length : Math.min(prev + 1, frames.length - 1)));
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
  }, [frames, fps, loop]);

  return (
    <View style={style}>
      {frames.map((src, idx) => (
        <Image
          key={idx}
          source={src}
          style={[styles.frame, idx === i ? styles.on : styles.off, !!tint && { tintColor: tint }]}
          resizeMode="contain"
          fadeDuration={0}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Ancho/alto explícito (no solo absoluteFill): en Android la Image posicionada
  // absoluta sin tamaño no computa el `contain` y sale en blanco.
  frame: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  on: { opacity: 1 },
  off: { opacity: 0 },
});
