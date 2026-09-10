import type { CompletionEntity, SetCompletionInput, ToggleResult } from './completion.entity';

export interface CompletionRepository {
  // Idempotente: si existe (item, día) lo borra; si no, lo crea con count=1.
  toggle(userId: string, itemId: string, day: string): Promise<ToggleResult>;
  // Fija count y/o cronómetro. count<=0 borra la fila.
  set(userId: string, input: SetCompletionInput): Promise<CompletionEntity | null>;
  findAllByUser(userId: string): Promise<CompletionEntity[]>;
  findByItem(userId: string, itemId: string): Promise<CompletionEntity[]>;
}

export const COMPLETION_REPOSITORY = Symbol('COMPLETION_REPOSITORY');
