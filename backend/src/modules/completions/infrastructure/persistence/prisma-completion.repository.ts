import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { CompletionRepository } from '../../domain/completion.repository.port';
import type { CompletionEntity, ToggleResult } from '../../domain/completion.entity';

@Injectable()
export class PrismaCompletionRepository implements CompletionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async toggle(userId: string, itemId: string, day: string): Promise<ToggleResult> {
    const item = await this.prisma.item.findFirst({
      where: { id: itemId, userId },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Item no encontrado');

    const existing = await this.prisma.completion.findUnique({
      where: { itemId_day: { itemId, day } },
    });
    if (existing) {
      await this.prisma.completion.delete({ where: { id: existing.id } });
      return { status: 'off', completion: null };
    }
    const created = await this.prisma.completion.create({
      data: { userId, itemId, day, completedAt: new Date() },
    });
    return { status: 'on', completion: created };
  }

  // Fija el contador del día. count<=0 → borra la fila (status 'off').
  async setCount(
    userId: string,
    itemId: string,
    day: string,
    count: number,
  ): Promise<ToggleResult> {
    const item = await this.prisma.item.findFirst({
      where: { id: itemId, userId },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Item no encontrado');

    if (count <= 0) {
      await this.prisma.completion.deleteMany({ where: { itemId, day } });
      return { status: 'off', completion: null };
    }
    const saved = await this.prisma.completion.upsert({
      where: { itemId_day: { itemId, day } },
      create: { userId, itemId, day, count, completedAt: new Date() },
      update: { count }, // no se toca completedAt: marca la PRIMERA del día
    });
    return { status: 'on', completion: saved };
  }

  findAllByUser(userId: string): Promise<CompletionEntity[]> {
    return this.prisma.completion.findMany({ where: { userId } });
  }

  // Completions desde `sinceDay` (inclusive). `day` es "YYYY-MM-DD", así que el
  // orden lexicográfico ES el cronológico y `gte` sobre el string alcanza — sin
  // castear a fecha, que impediría usar el índice.
  //
  // Sirve al snapshot (GET /data): `findAllByUser` traía TODO el historial en cada
  // arranque de la app. Usa el índice (userId, day) que ya existía.
  findRecentByUser(userId: string, sinceDay: string): Promise<CompletionEntity[]> {
    return this.prisma.completion.findMany({
      where: { userId, day: { gte: sinceDay } },
    });
  }

  findByItem(userId: string, itemId: string): Promise<CompletionEntity[]> {
    return this.prisma.completion.findMany({ where: { userId, itemId } });
  }
}
