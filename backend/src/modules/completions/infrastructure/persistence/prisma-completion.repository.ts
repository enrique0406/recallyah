import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { CompletionRepository } from '../../domain/completion.repository.port';
import type { CompletionEntity, ToggleResult } from '../../domain/completion.entity';

function toEntity(row: {
  id: string;
  userId: string;
  itemId: string;
  day: string;
  count: number;
  completedAt: Date | null;
  timerEndsAt: Date | null;
}): CompletionEntity {
  return {
    id: row.id,
    userId: row.userId,
    itemId: row.itemId,
    day: row.day,
    count: row.count,
    completedAt: row.completedAt,
    timerEndsAt: row.timerEndsAt,
  };
}

function timesPerDay(targetType: string | null, targetCount: number | null): number {
  if (targetType === 'daily' && targetCount && targetCount > 1) return targetCount;
  return 1;
}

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
    return { status: 'on', completion: toEntity(created) };
  }

  // Fija el contador del día y, opcional, el cronómetro. Un usuario solo puede
  // tener UN timer futuro a la vez. count<=0 sin timer → borra la fila.
  async setCount(
    userId: string,
    itemId: string,
    day: string,
    count: number,
    timerEndsAt?: Date | null,
  ): Promise<ToggleResult> {
    const item = await this.prisma.item.findFirst({
      where: { id: itemId, userId },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Item no encontrado');

    return this.prisma.$transaction(async (tx) => {
      await this.finalizeIn(tx, userId);

      const existing = await tx.completion.findUnique({
        where: { itemId_day: { itemId, day } },
      });

      const nextTimer =
        timerEndsAt === undefined ? (existing?.timerEndsAt ?? null) : timerEndsAt;

      if (nextTimer && nextTimer.getTime() > Date.now()) {
        const other = await tx.completion.findFirst({
          where: {
            userId,
            timerEndsAt: { gt: new Date() },
            NOT: { itemId, day },
          },
          select: { id: true },
        });
        if (other) {
          throw new ConflictException({
            code: 'timer-active',
            message: 'Ya hay un cronómetro en curso. Cancelalo o esperá a que termine.',
          });
        }
      }

      if (count <= 0 && !nextTimer) {
        if (existing) await tx.completion.delete({ where: { id: existing.id } });
        return { status: 'off' as const, completion: null };
      }

      const now = new Date();
      const row = existing
        ? await tx.completion.update({
            where: { id: existing.id },
            data: {
              count,
              timerEndsAt: nextTimer,
              completedAt: count > 0 ? (existing.completedAt ?? now) : existing.completedAt,
            },
          })
        : await tx.completion.create({
            data: {
              userId,
              itemId,
              day,
              count,
              timerEndsAt: nextTimer,
              completedAt: count > 0 ? now : null,
            },
          });
      return { status: 'on' as const, completion: toEntity(row) };
    });
  }

  async finalizeExpiredTimers(userId: string): Promise<number> {
    return this.prisma.$transaction((tx) => this.finalizeIn(tx, userId));
  }

  private async finalizeIn(tx: Prisma.TransactionClient, userId: string): Promise<number> {
    const now = new Date();
    const expired = await tx.completion.findMany({
      where: { userId, timerEndsAt: { lte: now } },
      include: {
        item: { select: { targetType: true, targetCount: true } },
      },
    });
    for (const row of expired) {
      const cap = timesPerDay(row.item.targetType, row.item.targetCount);
      await tx.completion.update({
        where: { id: row.id },
        data: {
          count: Math.min(row.count + 1, cap),
          timerEndsAt: null,
          completedAt: row.completedAt ?? now,
        },
      });
    }
    return expired.length;
  }

  findAllByUser(userId: string): Promise<CompletionEntity[]> {
    return this.prisma.completion.findMany({ where: { userId } }).then((rows) => rows.map(toEntity));
  }

  findRecentByUser(userId: string, sinceDay: string): Promise<CompletionEntity[]> {
    return this.prisma.completion
      .findMany({
        where: { userId, day: { gte: sinceDay } },
      })
      .then((rows) => rows.map(toEntity));
  }

  findByItem(userId: string, itemId: string): Promise<CompletionEntity[]> {
    return this.prisma.completion
      .findMany({ where: { userId, itemId } })
      .then((rows) => rows.map(toEntity));
  }
}
