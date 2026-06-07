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
      data: { userId, itemId, day },
    });
    return { status: 'on', completion: created };
  }

  findAllByUser(userId: string): Promise<CompletionEntity[]> {
    return this.prisma.completion.findMany({ where: { userId } });
  }

  findByItem(userId: string, itemId: string): Promise<CompletionEntity[]> {
    return this.prisma.completion.findMany({ where: { userId, itemId } });
  }
}
