import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import {
  FREE_ITEM_LIMIT,
  FREE_LIMITS,
  ITEM_KIND_LABEL,
  itemKind,
  type ItemKind,
} from '../../../../core/domain/plan-limits';
import { PlanService } from '../../../billing/application/plan.service';
import { RecalcPetPointsUseCase } from '../../../pet/application/use-cases/pet.use-cases';
import { ITEM_REPOSITORY, type ItemRepository } from '../../domain/item.repository.port';
import { assertNotGymManaged } from '../../domain/gym-managed';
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
    if (!data.archived) await assertFreeSlot(this.prisma, this.repo, userId, itemKind(data));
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

// Chequeo del cupo del plan gratis, POR TIPO (2 rutinas · 5 hábitos · 3 eventos).
// Lo usan crear, desarchivar y cambiar de tipo: las tres acciones suman un item
// ACTIVO a un tipo, así que las tres tienen que pasar por acá (si no, desarchivar
// o convertir una rutina en hábito sería la puerta de atrás para pasar el tope).
async function assertFreeSlot(
  prisma: PrismaService,
  repo: ItemRepository,
  userId: string,
  kind: ItemKind,
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isPro: true },
  });
  if (user?.isPro) return; // Pro no tiene tope
  const active = await repo.countActiveByUserAndKind(userId, kind);
  if (active >= FREE_LIMITS[kind]) {
    throw new ForbiddenException(
      `Llegaste al límite del plan gratis (${FREE_LIMITS[kind]} ${ITEM_KIND_LABEL[kind]}). Archivá alguno o pasá a Pro.`,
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
    await assertNotGymManaged(this.prisma, userId, id); // la rutina de un gimnasio solo la cambia el gimnasio
    // Un item congelado NO se edita. Si se pudiera, el congelamiento no serviría
    // de nada: se paga un mes, se crean 40 hábitos y después se reciclan editando
    // los mismos para siempre.
    //
    // La ÚNICA excepción es archivarlo (sacárselo de encima). Y tiene que ser eso y
    // NADA MÁS: antes bastaba con mandar `archived: true` junto al resto del patch
    // para saltarse el guard y editar el item igual — el bypass exacto que esto
    // venía a impedir.
    if (!esSoloArchivar(patch)) await this.plan.assertNotFrozen(userId, id);
    // Un PATCH { archived: false } es un desarchivado: cuenta para el cupo. Y
    // cambiar el tipo de un item activo (rutina → hábito, etc.) lo suma al cupo
    // del tipo nuevo.
    const tocaTipo =
      patch.archived === false || patch.date !== undefined || patch.isHabit !== undefined;
    if (tocaTipo) {
      const actual = await this.repo.findById(userId, id);
      if (actual) {
        const nuevo = itemKind({
          date: patch.date !== undefined ? patch.date : actual.date,
          isHabit: patch.isHabit ?? actual.isHabit,
        });
        const quedaActivo = patch.archived === false || (patch.archived === undefined && !actual.archived);
        // Suma al cupo si estaba archivado (desarchivar) o si cambia de tipo.
        const sumaAlTipo = actual.archived || nuevo !== itemKind(actual);
        if (quedaActivo && sumaAlTipo) await assertFreeSlot(this.prisma, this.repo, userId, nuevo);
      }
    }
    return this.repo.update(userId, id, patch);
  }
}

@Injectable()
export class ArchiveItemUseCase {
  constructor(
    @Inject(ITEM_REPOSITORY) private readonly repo: ItemRepository,
    private readonly prisma: PrismaService,
  ) {}
  async execute(userId: string, id: string): Promise<ItemEntity> {
    await assertNotGymManaged(this.prisma, userId, id);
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
    const actual = await this.repo.findById(userId, id);
    await assertFreeSlot(this.prisma, this.repo, userId, itemKind(actual ?? {}));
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
    private readonly prisma: PrismaService,
  ) {}
  async execute(userId: string, id: string): Promise<void> {
    await assertNotGymManaged(this.prisma, userId, id);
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
    private readonly prisma: PrismaService,
  ) {}
  // Reemplaza el set de tags del item por los tagIds dados (vía item_tags).
  //
  // Cambiar los tags TAMBIÉN es editar: sin este chequeo, un item congelado se
  // podía re-etiquetar libremente por API (el guard estaba solo en el PATCH).
  async execute(userId: string, itemId: string, tagIds: string[]): Promise<void> {
    await assertNotGymManaged(this.prisma, userId, itemId);
    await this.plan.assertNotFrozen(userId, itemId);
    return this.repo.setTags(userId, itemId, tagIds);
  }
}
