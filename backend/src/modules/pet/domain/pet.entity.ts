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

// Selección del tipo al nacer, con sesgo por género:
//   f → ~60% princesa, resto repartido; m o sin dato → tercios parejos.
export function pickGeckoType(gender?: Gender): GeckoType {
  const r = Math.random();
  if (gender === 'f') {
    if (r < 0.6) return 'princesa';
    return r < 0.8 ? 'mago' : 'ninja';
  }
  if (r < 1 / 3) return 'princesa';
  return r < 2 / 3 ? 'mago' : 'ninja';
}
