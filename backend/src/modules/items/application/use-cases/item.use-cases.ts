import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import { ITEM_REPOSITORY, type ItemRepository } from '../../domain/item.repository.port';
import type { ItemData, ItemEntity } from '../../domain/item.entity';

// Cupo del plan gratis: máximo de items (rutinas/hábitos) ACTIVOS por usuario.
// El frontend también lo chequea, pero el server es la autoridad. Los usuarios
// Pro no tienen tope.
export const FREE_ITEM_LIMIT = 15;

// Casos de uso de Item. Dependen del PUERTO ItemRepository, no de Prisma.
@Injectable()
export class CreateItemUseCase {
  constructor(
    @Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository,
    private readonly prisma: PrismaService,
  ) {}
  async execute(userId: string, data: ItemData): Promise<ItemEntity> {
    // Solo cuenta para items NUEVOS (no para re-crear uno archivado). El cliente
    // genera ids únicos, así que un retry con el mismo id colisiona por PK, no acá.
    if (!data.archived) {
      // El tope del plan gratis no aplica a Pro. Consulta puntual (solo al crear).
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { isPro: true },
      });
      if (!user?.isPro) {
        const active = await this.repo.countActiveByUser(userId);
        if (active >= FREE_ITEM_LIMIT) {
          throw new ForbiddenException(
            `Llegaste al límite del plan gratis (${FREE_ITEM_LIMIT} elementos activos). Archivá alguno o pasá a Pro.`,
          );
        }
      }
    }
    return this.repo.create(userId, data);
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

@Injectable()
export class SetItemTagsUseCase {
  constructor(@Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository) {}
  // Reemplaza el set de tags del item por los tagIds dados (vía item_tags).
  execute(userId: string, itemId: string, tagIds: string[]): Promise<void> {
    return this.repo.setTags(userId, itemId, tagIds);
  }
}
