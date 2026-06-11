import type { ItemData, ItemEntity } from './item.entity';

// PUERTO de persistencia de items.
export interface ItemRepository {
  create(userId: string, data: ItemData): Promise<ItemEntity>;
  update(userId: string, id: string, patch: ItemData): Promise<ItemEntity>;
  findById(userId: string, id: string): Promise<ItemEntity | null>;
  findAllByUser(userId: string): Promise<ItemEntity[]>;
  // Cantidad de items activos (no archivados) del usuario. Para el cupo del plan gratis.
  countActiveByUser(userId: string): Promise<number>;
  reorder(userId: string, orderedIds: string[]): Promise<void>;
  // Reemplaza el set de tags del item (filas item_tags) por los tagIds dados.
  setTags(userId: string, itemId: string, tagIds: string[]): Promise<void>;
}

export const ITEM_REPOSITORY = Symbol('ITEM_REPOSITORY');
