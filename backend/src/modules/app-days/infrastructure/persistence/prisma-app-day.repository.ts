import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { AppDayRepository } from '../../domain/app-day.repository.port';

@Injectable()
export class PrismaAppDayRepository implements AppDayRepository {
  constructor(private readonly prisma: PrismaService) {}

  async touch(userId: string, day: string): Promise<void> {
    await this.prisma.appDay.upsert({
      where: { userId_day: { userId, day } },
      create: { userId, day },
      update: {},
    });
  }

  async findAllByUser(userId: string): Promise<string[]> {
    const rows = await this.prisma.appDay.findMany({
      where: { userId },
      select: { day: true },
    });
    return rows.map((r) => r.day);
  }
}
