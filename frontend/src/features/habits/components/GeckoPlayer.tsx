import { useEffect, useRef, useState } from 'react';

// Reproductor de animación por frames PNG sueltos.
// - Recorre `frames` a `fps` fijo. loop=true → en bucle; loop=false → una sola
//   vez, retiene el último frame y dispara onEnd (se usa para la interacción,
//   que vuelve a idle al terminar).
// - RENDIMIENTO: pausa el bucle si la zona no está visible (IntersectionObserver)
//   o si la pestaña está oculta (document.hidden).
// - prefers-reduced-motion → frame estático (sin bucle); si !loop, llama onEnd.
// - La PRECARGA de las imágenes la hace quien provee `frames` (ver usePetFrames):
//   acá ya llegan como URLs listas.
//
// Tip: para reiniciar la reproducción desde 0 al cambiar de set (idle↔inter,
// claro↔oscuro), montá el componente con una `key` distinta.
interface GeckoPlayerProps {
  frames: string[];
  fps?: number;
  loop?: boolean;
  onEnd?: () => void;
  alt?: string;
  className?: string;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export default function GeckoPlayer({
  frames,
  fps = 7,
  loop = true,
  onEnd,
  alt = '',
  className = '',
}: GeckoPlayerProps) {
  const [idx, setIdx] = useState(0);
  const imgRef = useRef<HTMLImageElement>(null);
  const onEndRef = useRef(onEnd);
  useEffect(() => {
    onEndRef.current = onEnd;
  }, [onEnd]);
  const reduced = prefersReducedMotion();

  useEffect(() => {
    if (frames.length === 0) return;
    // Sin animación: un frame, o el usuario pide menos movimiento.
    if (reduced || frames.length === 1) {
      if (!loop) onEndRef.current?.();
      return;
    }

    let raf = 0;
    let last = 0;
    let visible = true;
    let stopped = false;
    let cur = 0; // índice local (el componente se remonta por key → arranca en 0)
    const interval = 1000 / fps;
    const el = imgRef.current;

    const io =
      el && 'IntersectionObserver' in window
        ? new IntersectionObserver(
            (entries) => {
              visible = entries[0]?.isIntersecting ?? true;
            },
            { threshold: 0.01 },
          )
        : null;
    if (el && io) io.observe(el);

    const tick = (t: number) => {
      if (stopped) return;
      if (visible && !document.hidden) {
        if (!last) last = t;
        if (t - last >= interval) {
          last = t;
          cur += 1;
          if (cur >= frames.length) {
            if (loop) {
              cur = 0;
              setIdx(0);
            } else {
              cur = frames.length - 1;
              setIdx(cur); // retiene el último frame
              stopped = true;
              onEndRef.current?.(); // fuera del updater de setState (rAF callback)
              return;
            }
          } else {
            setIdx(cur);
          }
        }
      } else {
        last = 0; // al volver no salta varios frames de golpe
      }
      if (!stopped) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      if (io) io.disconnect();
    };
  }, [frames, fps, loop, reduced]);

  if (frames.length === 0) return null;
  const src = frames[Math.min(idx, frames.length - 1)];
  return (
    <img
      ref={imgRef}
      className={className}
      src={src}
      alt={alt}
      aria-hidden={alt ? undefined : 'true'}
      draggable={false}
    />
  );
}
