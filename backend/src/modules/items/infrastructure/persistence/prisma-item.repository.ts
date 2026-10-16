import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { ItemRepository } from '../../domain/item.repository.port';
import type { ItemData, ItemEntity } from '../../domain/item.entity';
import { toDomain, toPrismaCreate, toPrismaUpdate } from './item.mapper';
import { kindWhere, type ItemKind } from '../../../../core/domain/plan-limits';

@Injectable()
export class PrismaItemRepository implements ItemRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, data: ItemData): Promise<ItemEntity> {
    const row = await this.prisma.item.create({ data: toPrismaCreate(userId, data) });
    return toDomain(row);
  }

  async update(userId: string, id: string, patch: ItemData): Promise<ItemEntity> {
    await this.ensureOwned(userId, id);
    const row = await this.prisma.item.update({
      where: { id },
      data: toPrismaUpdate(patch),
    });
    return toDomain(row);
  }

  // Tombstone, NO un DELETE físico: sin esto, el ON DELETE CASCADE del schema se
  // lleva completions e item_tags, y con ellas el progreso ya ganado (puntos,
  // heatmap, rachas) — ver el comentario de `deletedAt` en schema.prisma. El item
  // queda invisible para siempre (findAllByUser/findById/ensureOwned ya no lo ven),
  // pero su historial sigue en la base intacto.
  async delete(userId: string, id: string): Promise<void> {
    await this.ensureOwned(userId, id);
    await this.prisma.item.update({
      where: { id },
      data: { deletedAt: new Date(), archived: true },
    });
  }

  async findIdsByTag(userId: string, tagId: string): Promise<string[]> {
    const rows = await this.prisma.itemTag.findMany({
      where: { tagId, item: { userId, deletedAt: null } },
      select: { itemId: true },
    });
    return rows.map((r) => r.itemId);
  }

  async findById(userId: string, id: string): Promise<ItemEntity | null> {
    const row = await this.prisma.item.findFirst({ where: { id, userId, deletedAt: null } });
    return row ? toDomain(row) : null;
  }

  countActiveByUser(userId: string): Promise<number> {
    return this.prisma.item.count({ where: { userId, archived: false, deletedAt: null } });
  }

  countActiveByUserAndKind(userId: string, kind: ItemKind): Promise<number> {
    return this.prisma.item.count({
      where: { userId, archived: false, deletedAt: null, ...kindWhere(kind) },
    });
  }

  async findAllByUser(userId: string): Promise<ItemEntity[]> {
    const rows = await this.prisma.item.findMany({
      where: { userId, deletedAt: null },
      orderBy: { order: 'asc' },
      // Trae los nombres de tag adjuntos (item_tags → tag) para el snapshot.
      include: { itemTags: { include: { tag: { select: { name: true } } } } },
    });
    return rows.map(toDomain);
  }

  // Reemplaza el set de tags del item: borra sus filas item_tags y reinserta las
  // de los tagIds que REALMENTE pertenecen al usuario (defensivo: ignora ids
  // ajenos o aún no sincronizados, evitando un 500 por FK). Todo en transacción.
  async setTags(userId: string, itemId: string, tagIds: string[]): Promise<void> {
    await this.ensureOwned(userId, itemId);
    const validIds = tagIds.length
      ? (
          await this.prisma.tag.findMany({
            where: { userId, id: { in: tagIds } },
            select: { id: true },
          })
        ).map((t) => t.id)
      : [];
    await this.prisma.$transaction([
      this.prisma.itemTag.deleteMany({ where: { itemId } }),
      ...(validIds.length
        ? [
            this.prisma.itemTag.createMany({
              data: validIds.map((tagId) => ({ itemId, tagId })),
            }),
          ]
        : []),
    ]);
  }

  async reorder(userId: string, orderedIds: string[]): Promise<void> {
    await this.prisma.$transaction(
      orderedIds.map((id, index) =>
        this.prisma.item.updateMany({
          where: { id, userId },
          data: { order: index },
        }),
      ),
    );
  }

  private async ensureOwned(userId: string, id: string): Promise<void> {
    const found = await this.prisma.item.findFirst({
      where: { id, userId, deletedAt: null },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Item no encontrado');
  }
}
