// Fotos de los tipos de gimnasio (cuadradas, WebP). Se piden por clave.
import barrio from '@/assets/landing/gym/segments/barrio.webp';
import crossfit from '@/assets/landing/gym/segments/crossfit.webp';
import pilates from '@/assets/landing/gym/segments/pilates.webp';
import entrenador from '@/assets/landing/gym/segments/entrenador.webp';

export const PHOTOS = { barrio, crossfit, pilates, entrenador } as const;
export type PhotoKey = keyof typeof PHOTOS;
