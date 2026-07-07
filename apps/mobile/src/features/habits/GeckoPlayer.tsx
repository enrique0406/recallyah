import { useEffect, useRef, useState } from "react";
import { Image, type ImageSourcePropType, type ImageStyle, type StyleProp } from "react-native";

// Reproductor de frames (GeckoPlayer del web): cicla una lista de imágenes a
// `fps`. `loop` para el idle; sin loop reproduce una vez y llama `onEnd` (para
// la interacción / ruptura del huevo). `fadeDuration=0` evita el fundido de
// Image en Android → animación fluida.
export function GeckoPlayer({
  frames,
  fps,
  loop = true,
  onEnd,
  style,
}: {
  frames: ImageSourcePropType[];
  fps: number;
  loop?: boolean;
  onEnd?: () => void;
  style?: StyleProp<ImageStyle>;
}) {
  const [i, setI] = useState(0);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  useEffect(() => {
    setI(0);
    if (frames.length === 0) return;
    if (frames.length === 1) {
      // Un solo frame: si no es loop, avisá el fin fuera del render.
      if (!loop) {
        const to = setTimeout(() => onEndRef.current?.(), 0);
        return () => clearTimeout(to);
      }
      return;
    }
    const interval = Math.max(1, Math.round(1000 / fps));
    const id = setInterval(() => {
      // El updater NO llama onEnd (dispararía setState del padre en render);
      // el fin se maneja con un timeout aparte.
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
    <Image source={frames[i] ?? frames[0]} style={style} resizeMode="contain" fadeDuration={0} />
  );
}
