import { useEffect, useState } from 'react';
import type { FrameLoader } from '@/data/petFrames';

// Resuelve una lista de loaders perezosos a URLs y las precarga (new Image()).
// `enabled` controla la carga: si es false NO se descarga nada (así el set de
// un estado que no está activo —otra fase/tema/estado— nunca pesa). Cuando pasa
// a true, descarga ese set y lo precarga para que el cambio sea instantáneo.
//
// Mientras el set actual no resolvió, devolvemos [] — NUNCA las URLs del set
// anterior. Si no, GeckoPlayer se remonta (key por fase) y anima el adulto
// etiquetado como fase 1. Quien quiera evitar el parpadeo retiene el último
// set bueno (ver EvoGecko / PetZone).
export function usePetFrames(loaders: FrameLoader[], enabled: boolean): string[] {
  const [state, setState] = useState<{ loaders: FrameLoader[]; urls: string[] }>({
    loaders,
    urls: [],
  });

  useEffect(() => {
    if (!enabled || loaders.length === 0) {
      setState({ loaders, urls: [] });
      return;
    }
    let alive = true;
    Promise.all(loaders.map((load) => load())).then((list) => {
      if (!alive) return;
      list.forEach((src) => {
        const im = new Image();
        im.src = src;
      });
      setState({ loaders, urls: list });
    });
    return () => {
      alive = false;
    };
  }, [loaders, enabled]);

  if (!enabled || loaders.length === 0) return [];
  if (state.loaders !== loaders) return [];
  return state.urls;
}
