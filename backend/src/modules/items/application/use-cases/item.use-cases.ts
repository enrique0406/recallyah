import { Inject, Injectable } from '@nestjs/common';
import { ITEM_REPOSITORY, type ItemRepository } from '../../domain/item.repository.port';
import type { ItemData, ItemEntity } from '../../domain/item.entity';

// Casos de uso de Item. Dependen del PUERTO ItemRepository, no de Prisma.
@Injectable()
export class CreateItemUseCase {
  constructor(@Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository) {}
  execute(userId: string, data: ItemData): Promise<ItemEntity> {
    return this.repo.create(userId, data);
  }
}

@Injectable()
export class CreateItemsUseCase {
  constructor(@Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository) {}
  execute(userId: string, data: ItemData[]): Promise<ItemEntity[]> {
    return this.repo.createMany(userId, data);
  }
}

@Injectable()
export class UpdateItemUseCase {
  constructor(@Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository) {}
  execute(userId: string, id: string, patch: ItemData): Promise<ItemEntity> {
    return this.repo.update(userId, id, patch);
  }
}

@Injectable()
export class ArchiveItemUseCase {
  constructor(@Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository) {}
  execute(userId: string, id: string): Promise<ItemEntity> {
    return this.repo.update(userId, id, { archived: true });
  }
}

@Injectable()
export class ReorderItemsUseCase {
  constructor(@Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository) {}
  execute(userId: string, orderedIds: string[]): Promise<void> {
    return this.repo.reorder(userId, orderedIds);
  }
}

@Injectable()
export class ListItemsUseCase {
  constructor(@Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository) {}
  execute(userId: string): Promise<ItemEntity[]> {
    return this.repo.findAllByUser(userId);
  }
}
