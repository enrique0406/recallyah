import { useEffect, useState } from 'react';
import type { FrameLoader } from '../data/petFrames';

// Resuelve una lista de loaders perezosos a URLs y las precarga (new Image()).
// `enabled` controla la carga: si es false NO se descarga nada (así el set de
// un estado que no está activo —otra fase/tema/estado— nunca pesa). Cuando pasa
// a true, descarga ese set y lo precarga para que el cambio sea instantáneo.
export function usePetFrames(loaders: FrameLoader[], enabled: boolean): string[] {
  const [urls, setUrls] = useState<string[]>([]);

  useEffect(() => {
    // Deshabilitado: no se descarga nada (se queda con las URLs que tuviera; si
    // nunca estuvo activo, queda en []). Así un set inactivo nunca pesa.
    if (!enabled || loaders.length === 0) return;
    let alive = true;
    Promise.all(loaders.map((load) => load())).then((list) => {
      if (!alive) return;
      // Precarga en caché del navegador para que no parpadee al reproducir.
      list.forEach((src) => {
        const im = new Image();
        im.src = src;
      });
      setUrls(list);
    });
    return () => {
      alive = false;
    };
  }, [loaders, enabled]);

  return urls;
}
