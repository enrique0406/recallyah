import type { CompletionEntity, ToggleResult } from './completion.entity';

export interface CompletionRepository {
  // Idempotente: si existe (item, día) lo borra; si no, lo crea (count=1).
  toggle(userId: string, itemId: string, day: string): Promise<ToggleResult>;
  // Fija las veces hechas ese día (hábitos con varias/día). count<=0 borra la fila.
  setCount(userId: string, itemId: string, day: string, count: number): Promise<ToggleResult>;
  findAllByUser(userId: string): Promise<CompletionEntity[]>;
  findByItem(userId: string, itemId: string): Promise<CompletionEntity[]>;
}

export const COMPLETION_REPOSITORY = Symbol('COMPLETION_REPOSITORY');
