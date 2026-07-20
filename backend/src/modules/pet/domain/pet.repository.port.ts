import type { GeckoType } from '../../../core/domain/types';
import type { PetStateEntity } from './pet.entity';

export interface PetRepository {
  // Devuelve el estado del usuario o el huevo por defecto si aún no existe fila.
  findByUser(userId: string): Promise<PetStateEntity>;
  // Persiste la eclosión (upsert). El latch de idempotencia lo cuida el caso de uso.
  hatch(userId: string, tipo: GeckoType): Promise<PetStateEntity>;
  // Recalcula `puntos` y `fase` desde CERO a partir del historial de completions y
  // los persiste. Es el servidor —no el cliente— quien fija los puntos.
  recalcPoints(userId: string): Promise<PetStateEntity>;
}

export const PET_REPOSITORY = Symbol('PET_REPOSITORY');
