import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { CompletionRepository } from '../../domain/completion.repository.port';
import type {
  CompletionEntity,
  SetCompletionInput,
  ToggleResult,
} from '../../domain/completion.entity';

function toEntity(row: {
  id: string;
  userId: string;
  itemId: string;
  day: string;
  count: number;
  timerEndsAt: Date | null;
}): CompletionEntity {
  return {
    id: row.id,
    userId: row.userId,
    itemId: row.itemId,
    day: row.day,
    count: row.count,
    timerEndsAt: row.timerEndsAt,
  };
}

@Injectable()
export class PrismaCompletionRepository implements CompletionRepository {
  constructor(private readonly prisma: PrismaService) {}

  private async requireItem(userId: string, itemId: string): Promise<void> {
    const item = await this.prisma.item.findFirst({
      where: { id: itemId, userId },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Item no encontrado');
  }

  async toggle(userId: string, itemId: string, day: string): Promise<ToggleResult> {
    await this.requireItem(userId, itemId);

    const existing = await this.prisma.completion.findUnique({
      where: { itemId_day: { itemId, day } },
    });
    if (existing) {
      await this.prisma.completion.delete({ where: { id: existing.id } });
      return { status: 'off', completion: null };
    }
    const created = await this.prisma.completion.create({
      data: { userId, itemId, day, count: 1 },
    });
    return { status: 'on', completion: toEntity(created) };
  }

  async set(userId: string, input: SetCompletionInput): Promise<CompletionEntity | null> {
    await this.requireItem(userId, input.itemId);

    const existing = await this.prisma.completion.findUnique({
      where: { itemId_day: { itemId: input.itemId, day: input.day } },
    });

    const nextCount = input.count ?? existing?.count ?? 0;
    const timerEndsAt =
      input.timerEndsAt === undefined ? (existing?.timerEndsAt ?? null) : input.timerEndsAt;

    if (nextCount <= 0 && !timerEndsAt) {
      if (existing) await this.prisma.completion.delete({ where: { id: existing.id } });
      return null;
    }

    const row = existing
      ? await this.prisma.completion.update({
          where: { id: existing.id },
          data: { count: nextCount, timerEndsAt },
        })
      : await this.prisma.completion.create({
          data: {
            userId,
            itemId: input.itemId,
            day: input.day,
            count: nextCount,
            timerEndsAt,
          },
        });
    return toEntity(row);
  }

  findAllByUser(userId: string): Promise<CompletionEntity[]> {
    return this.prisma.completion.findMany({ where: { userId } }).then((rows) => rows.map(toEntity));
  }

  findByItem(userId: string, itemId: string): Promise<CompletionEntity[]> {
    return this.prisma.completion
      .findMany({ where: { userId, itemId } })
      .then((rows) => rows.map(toEntity));
  }
}
