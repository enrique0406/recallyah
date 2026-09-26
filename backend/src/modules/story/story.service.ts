import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';

@Injectable()
export class StoryService {
  constructor(private readonly prisma: PrismaService) {}

  async enter(email: string, acceptTerms: boolean) {
    if (!acceptTerms) {
      throw new BadRequestException('Tenés que aceptar los términos.');
    }
    const normalized = email.trim().toLowerCase();
    const now = new Date();
    const reader = await this.prisma.storyReader.upsert({
      where: { email: normalized },
      create: { email: normalized, termsAcceptedAt: now },
      update: { termsAcceptedAt: now },
    });
    await this.prisma.storyEvent.create({
      data: { readerId: reader.id, type: 'terms_accepted', payload: { email: normalized } },
    });
    return { ok: true };
  }

  async track(email: string, type: string, payload?: Record<string, unknown>) {
    const reader = await this.prisma.storyReader.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (!reader) {
      throw new BadRequestException('Primero tenés que dejar tu correo.');
    }
    await this.prisma.storyEvent.create({
      data: {
        readerId: reader.id,
        type: type.trim(),
        payload: payload ? (payload as Prisma.InputJsonValue) : undefined,
      },
    });
    return { ok: true };
  }

  async summary() {
    const [readers, events] = await Promise.all([
      this.prisma.storyReader.count(),
      this.prisma.storyEvent.groupBy({ by: ['type'], _count: { _all: true } }),
    ]);
    const counts = Object.fromEntries(events.map((row) => [row.type, row._count._all]));
    const distinct = (type: string) =>
      this.prisma.storyEvent.findMany({
        where: { type },
        distinct: ['readerId'],
        select: { readerId: true },
      });
    const [reached, continued, finished, answered] = await Promise.all([
      distinct('reached_chapter'),
      distinct('continued_reading'),
      distinct('finished_chapter'),
      distinct('answer'),
    ]);
    return {
      readers,
      enteredPage: counts.page_view ?? 0,
      reachedChapter: reached.length,
      continuedReading: continued.length,
      finishedChapter: finished.length,
      answered: answered.length,
      byType: counts,
    };
  }

  readers() {
    return this.prisma.storyReader.findMany({
      orderBy: { createdAt: 'desc' },
      include: { events: { orderBy: { createdAt: 'asc' } } },
    });
  }
}
