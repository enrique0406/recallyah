import type { CreateTagData, TagEntity } from './tag.entity';

// PUERTO de persistencia de tags (espeja ItemRepository).
export interface TagRepository {
  create(userId: string, data: CreateTagData): Promise<TagEntity>;
  updateColor(userId: string, id: string, color: string): Promise<TagEntity>;
  updateSkin(userId: string, id: string, skinId: string | null): Promise<TagEntity>;
  delete(userId: string, id: string): Promise<void>;
  findAllByUser(userId: string): Promise<TagEntity[]>;
  countByUser(userId: string): Promise<number>;
}

export const TAG_REPOSITORY = Symbol('TAG_REPOSITORY');
