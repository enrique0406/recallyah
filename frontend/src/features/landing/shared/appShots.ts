// Capturas reales de la app móvil (cuenta de demostración, 600 px de ancho).
import hoy from '@/assets/landing/app/hoy.webp';
import habitos from '@/assets/landing/app/habitos.webp';
import notas from '@/assets/landing/app/notas.webp';
import ligas from '@/assets/landing/app/ligas.webp';
import racha from '@/assets/landing/app/racha.webp';
import rutina from '@/assets/landing/app/rutina.webp';
import progreso from '@/assets/landing/app/progreso.webp';

export const APP_SHOTS = { hoy, habitos, notas, ligas, racha, rutina, progreso } as const;
export type AppShotKey = keyof typeof APP_SHOTS;
