import type { CompletionEntity, ToggleResult } from './completion.entity';

export interface CompletionRepository {
  // Idempotente: si existe (item, día) lo borra; si no, lo crea.
  toggle(userId: string, itemId: string, day: string): Promise<ToggleResult>;
  findAllByUser(userId: string): Promise<CompletionEntity[]>;
  findByItem(userId: string, itemId: string): Promise<CompletionEntity[]>;
}

export const COMPLETION_REPOSITORY = Symbol('COMPLETION_REPOSITORY');
