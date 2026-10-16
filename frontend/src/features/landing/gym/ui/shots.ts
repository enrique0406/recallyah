// Capturas reales del panel (datos de ejemplo). Se referencian por clave desde
// el contenido para que los textos no importen imágenes.
import inicio from '@/assets/landing/gym/home.webp';
import miembros from '@/assets/landing/gym/members.webp';
import pago from '@/assets/landing/gym/member-pay.webp';
import rutina from '@/assets/landing/gym/routine-editor.webp';
import clases from '@/assets/landing/gym/classes.webp';
import migym from '@/assets/landing/gym/mygym.webp';

export const SHOTS = { inicio, miembros, pago, rutina, clases, migym } as const;
export type ShotKey = keyof typeof SHOTS;
