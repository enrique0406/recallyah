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
    });
    return rows.map(toDomain);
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
