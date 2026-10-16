import type { ItemData, ItemEntity } from './item.entity';
import type { ItemKind } from '../../../core/domain/plan-limits';

// PUERTO de persistencia de items.
export interface ItemRepository {
  create(userId: string, data: ItemData): Promise<ItemEntity>;
  update(userId: string, id: string, patch: ItemData): Promise<ItemEntity>;
  // Borrado DEFINITIVO (no es archivar). Arrastra completions e item_tags por
  // ON DELETE CASCADE: se pierde el historial del item. No tiene vuelta atrás.
  delete(userId: string, id: string): Promise<void>;
  // Ids de los items que tienen ESE tag (para "borrar el tag y sus eventos").
  findIdsByTag(userId: string, tagId: string): Promise<string[]>;
  findById(userId: string, id: string): Promise<ItemEntity | null>;
  findAllByUser(userId: string): Promise<ItemEntity[]>;
  // Cantidad de items activos (no archivados) del usuario. Para el cupo del plan gratis.
  countActiveByUser(userId: string): Promise<number>;
  // Igual, pero solo de un tipo (rutina, hábito o evento): el cupo es por tipo.
  countActiveByUserAndKind(userId: string, kind: ItemKind): Promise<number>;
  reorder(userId: string, orderedIds: string[]): Promise<void>;
  // Reemplaza el set de tags del item (filas item_tags) por los tagIds dados.
  setTags(userId: string, itemId: string, tagIds: string[]): Promise<void>;
}

export const ITEM_REPOSITORY = Symbol('ITEM_REPOSITORY');
