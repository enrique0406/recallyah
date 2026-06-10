import type { Gender, GeckoType } from '../../../core/domain/types';

// Estado de la mascota (gecko de racha) persistido.
export interface PetStateEntity {
  eclosionado: boolean;
  tipo: GeckoType | null;
  fase: number;
  nacidoEl: Date | null;
  puntos: number;
}

// Estado inicial: huevo sin incubar.
export const EMPTY_PET: PetStateEntity = {
  eclosionado: false,
  tipo: null,
  fase: 0,
  nacidoEl: null,
  puntos: 0,
};

// Días cumplidos necesarios para que el huevo eclosione (espejo del front).
export const INCUBATION_DAYS = 3;

// Selección del tipo al nacer, con sesgo por género (juego de probabilidades):
//   f (mujer) → lo ideal es princesa (80%); chance menor de mago/ninja.
//   m (hombre) → los otros dos (mago/ninja, 50/50); nunca princesa.
//   sin dato → tercios parejos.
export function pickGeckoType(gender?: Gender): GeckoType {
  const r = Math.random();
  if (gender === 'f') {
    if (r < 0.8) return 'princesa';
    return r < 0.9 ? 'mago' : 'ninja';
  }
  if (gender === 'm') {
    return r < 0.5 ? 'mago' : 'ninja';
  }
  if (r < 1 / 3) return 'princesa';
  return r < 2 / 3 ? 'mago' : 'ninja';
}
