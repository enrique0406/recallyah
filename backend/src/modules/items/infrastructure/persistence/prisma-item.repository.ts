import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { ItemRepository } from '../../domain/item.repository.port';
import type { ItemData, ItemEntity } from '../../domain/item.entity';
import { toDomain, toPrismaCreate, toPrismaUpdate } from './item.mapper';

@Injectable()
export class PrismaItemRepository implements ItemRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, data: ItemData): Promise<ItemEntity> {
    const row = await this.prisma.item.create({ data: toPrismaCreate(userId, data) });
    return toDomain(row);
  }

  async createMany(userId: string, data: ItemData[]): Promise<ItemEntity[]> {
    // createMany no devuelve filas en MySQL; usamos una transacción de creates.
    const rows = await this.prisma.$transaction(
      data.map((d) => this.prisma.item.create({ data: toPrismaCreate(userId, d) })),
    );
    return rows.map(toDomain);
  }

  async update(userId: string, id: string, patch: ItemData): Promise<ItemEntity> {
    await this.ensureOwned(userId, id);
    const row = await this.prisma.item.update({
      where: { id },
      data: toPrismaUpdate(patch),
    });
    return toDomain(row);
  }

  async findById(userId: string, id: string): Promise<ItemEntity | null> {
    const row = await this.prisma.item.findFirst({ where: { id, userId } });
    return row ? toDomain(row) : null;
  }

  async findAllByUser(userId: string): Promise<ItemEntity[]> {
    const rows = await this.prisma.item.findMany({
      where: { userId },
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
    const found = await this.prisma.item.findFirst({ where: { id, userId }, select: { id: true } });
    if (!found) throw new NotFoundException('Item no encontrado');
  }
}
