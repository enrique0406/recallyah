import type { ItemData, ItemEntity } from './item.entity';

// PUERTO de persistencia de items.
export interface ItemRepository {
  create(userId: string, data: ItemData): Promise<ItemEntity>;
  createMany(userId: string, data: ItemData[]): Promise<ItemEntity[]>;
  update(userId: string, id: string, patch: ItemData): Promise<ItemEntity>;
  findById(userId: string, id: string): Promise<ItemEntity | null>;
  findAllByUser(userId: string): Promise<ItemEntity[]>;
  reorder(userId: string, orderedIds: string[]): Promise<void>;
}

export const ITEM_REPOSITORY = Symbol('ITEM_REPOSITORY');
