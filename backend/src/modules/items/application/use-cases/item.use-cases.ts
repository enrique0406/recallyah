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
    // Solo cuenta para items NUEVOS activos (no para re-crear uno archivado). El
    // cliente genera ids únicos: un retry con el mismo id colisiona por PK, no acá.
    if (!data.archived) await assertFreeSlot(this.prisma, this.repo, userId);
    return this.repo.create(userId, data);
  }
}

// Chequeo del cupo compartido por crear y desarchivar: las dos acciones suman un
// item ACTIVO, así que las dos tienen que pasar por acá (si no, desarchivar sería
// la puerta de atrás para tener 20 items en el plan gratis).
async function assertFreeSlot(prisma: PrismaService, repo: ItemRepository, userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isPro: true },
  });
  if (user?.isPro) return; // Pro no tiene tope
  const active = await repo.countActiveByUser(userId);
  if (active >= FREE_ITEM_LIMIT) {
    throw new ForbiddenException(
      `Llegaste al límite del plan gratis (${FREE_ITEM_LIMIT} elementos activos). Archivá alguno o pasá a Pro.`,
    );
  }
}

@Injectable()
export class UpdateItemUseCase {
  constructor(
    @Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository,
    private readonly prisma: PrismaService,
  ) {}
  async execute(userId: string, id: string, patch: ItemData): Promise<ItemEntity> {
    // Un PATCH { archived: false } es un desarchivado: cuenta para el cupo.
    if (patch.archived === false) await assertFreeSlot(this.prisma, this.repo, userId);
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
export class RestoreItemUseCase {
  constructor(
    @Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository,
    private readonly prisma: PrismaService,
  ) {}
  async execute(userId: string, id: string): Promise<ItemEntity> {
    await assertFreeSlot(this.prisma, this.repo, userId);
    return this.repo.update(userId, id, { archived: false });
  }
}

// Borrado DEFINITIVO: se lleva completions e item_tags (CASCADE). Sin vuelta.
@Injectable()
export class DeleteItemUseCase {
  constructor(@Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository) {}
  execute(userId: string, id: string): Promise<void> {
    return this.repo.delete(userId, id);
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
