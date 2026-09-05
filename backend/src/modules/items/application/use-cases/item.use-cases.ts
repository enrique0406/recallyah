import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import { FREE_ITEM_LIMIT } from '../../../../core/domain/plan-limits';
import { PlanService } from '../../../billing/application/plan.service';
import { RecalcPetPointsUseCase } from '../../../pet/application/use-cases/pet.use-cases';
import { ITEM_REPOSITORY, type ItemRepository } from '../../domain/item.repository.port';
import type { ItemData, ItemEntity } from '../../domain/item.entity';

// El cupo del plan gratis vive en core/domain/plan-limits (lo comparten items y
// billing). Se reexporta para no romper a quien ya lo importaba desde acá.
//
// Bajado de 15 a 10 el 2026-07-13 (decisión de producto). A quien ya tenga más de
// 10 NO se le quita nada: conserva sus items activos y usables, y simplemente no
// puede crear otro hasta bajar del tope. El congelamiento (frozenAt) es OTRA cosa
// y solo aplica al downgrade de Pro → Free.
export { FREE_ITEM_LIMIT };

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

// ¿El patch es EXCLUSIVAMENTE `{ archived: true }`? Es lo único que se le permite
// hacer a un item congelado. Cualquier otro campo presente (aunque venga junto a
// `archived: true`) es una edición y tiene que pasar por el guard.
function esSoloArchivar(patch: ItemData): boolean {
  const campos = Object.keys(patch).filter((k) => patch[k as keyof ItemData] !== undefined);
  return campos.length === 1 && campos[0] === 'archived' && patch.archived === true;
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
    private readonly plan: PlanService,
  ) {}
  async execute(userId: string, id: string, patch: ItemData): Promise<ItemEntity> {
    // Un item congelado NO se edita. Si se pudiera, el congelamiento no serviría
    // de nada: se paga un mes, se crean 40 hábitos y después se reciclan editando
    // los mismos para siempre.
    //
    // La ÚNICA excepción es archivarlo (sacárselo de encima). Y tiene que ser eso y
    // NADA MÁS: antes bastaba con mandar `archived: true` junto al resto del patch
    // para saltarse el guard y editar el item igual — el bypass exacto que esto
    // venía a impedir.
    if (!esSoloArchivar(patch)) await this.plan.assertNotFrozen(userId, id);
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

// Borrado DEFINITIVO desde la UI (sin vuelta: no hay `restore` para esto), pero
// es un TOMBSTONE (`deletedAt`), no un DELETE físico — ver el repo y el comentario
// en schema.prisma. Las completions del item sobreviven, así que los puntos que
// ya había ganado NO se recalculan hacia abajo.
//
// Se llama a `recalcPoints` de todas formas: es idempotente y barato (una query
// agrupada), y deja el contador auto-reparado si alguna vez hubo drift por otra
// vía. No debería cambiar nada en el caso normal.
@Injectable()
export class DeleteItemUseCase {
  constructor(
    @Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository,
    private readonly recalcPoints: RecalcPetPointsUseCase,
  ) {}
  async execute(userId: string, id: string): Promise<void> {
    await this.repo.delete(userId, id);
    await this.recalcPoints.execute(userId);
  }
}

@Injectable()
export class ReorderItemsUseCase {
  constructor(
    @Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository,
    private readonly plan: PlanService,
  ) {}
  // Reordenar también es editar. El impacto es chico (solo cambia `order`), pero la
  // regla es una sola: un item congelado no se toca hasta que el plan lo cubra.
  async execute(userId: string, orderedIds: string[]): Promise<void> {
    await this.plan.assertNoneFrozen(userId, orderedIds); // una query, no una por item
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
  constructor(
    @Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository,
    private readonly plan: PlanService,
  ) {}
  // Reemplaza el set de tags del item por los tagIds dados (vía item_tags).
  //
  // Cambiar los tags TAMBIÉN es editar: sin este chequeo, un item congelado se
  // podía re-etiquetar libremente por API (el guard estaba solo en el PATCH).
  async execute(userId: string, itemId: string, tagIds: string[]): Promise<void> {
    await this.plan.assertNotFrozen(userId, itemId);
    return this.repo.setTags(userId, itemId, tagIds);
  }
}
