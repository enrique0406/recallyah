// Resolución LAZY de los frames de la mascota (huevo + gecko).
//
// Igual idea que framesRacha.js de PR, pero con carga PEREZOSA: en PR el glob
// usa { eager: true } y precarga TODO; acá usamos eager:false, así cada PNG es
// un chunk aparte que solo se descarga cuando se invoca su loader. Pedimos
// únicamente el set del estado actual (tipo + fase + tema + estado), nunca los
// otros tipos/temas/fases.
import type { GeckoType } from '../domain/types';

export type PetTheme = 'light' | 'dark';
export type GeckoEstado = 'idle' | 'inter';

// Loader perezoso: () => Promise<urlDelPNG>
export type FrameLoader = () => Promise<string>;

// eager:false → no se descarga nada hasta llamar al loader.
const eggModules = import.meta.glob('../assets/pet/egg/*/*.png', {
  query: '?url',
  import: 'default',
}) as Record<string, FrameLoader>;

const geckoModules = import.meta.glob('../assets/pet/gecko/*/fase*/*/*/*.png', {
  query: '?url',
  import: 'default',
}) as Record<string, FrameLoader>;

// Los archivos están renumerados limpio (1.png, 2.png, …) → ordenar por ese nº.
const indexOf = (path: string): number => {
  const m = path.match(/\/(\d+)\.png$/);
  return m ? Number(m[1]) : 0;
};

function pickSorted(
  modules: Record<string, FrameLoader>,
  prefix: string,
): FrameLoader[] {
  return Object.entries(modules)
    .filter(([key]) => key.startsWith(prefix))
    .sort((a, b) => indexOf(a[0]) - indexOf(b[0]))
    .map(([, loader]) => loader);
}

// Frames del huevo por etapa de incubación:
//   'nest'  → día 1 (huevo en el nido)
//   'idle'  → día 2 (huevo "jump"); su frame 0 es un huevo normal quieto
//   'break' → día 3 (se rompe y nace)
export type EggKind = 'nest' | 'idle' | 'break';
export function eggFrames(kind: EggKind): FrameLoader[] {
  return pickSorted(eggModules, `../assets/pet/egg/${kind}/`);
}

// Frames del gecko según tipo / fase / estado / tema.
export function geckoFrames(
  tipo: GeckoType | null,
  fase: number,
  estado: GeckoEstado,
  theme: PetTheme,
): FrameLoader[] {
  if (!tipo) return [];
  return pickSorted(
    geckoModules,
    `../assets/pet/gecko/${tipo}/fase${fase}/${estado}/${theme}/`,
  );
}
