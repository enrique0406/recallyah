import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { XP_START_DAY, maxRewardDay, xpForKind } from '../../../core/domain/pet-points';

// XP de la semana en la liga GLOBAL (Oscar, 15 oct 2026: se compite por XP, ya no
// por tiempo sin usar el celular). Recalculo COMPLETO de la ventana de la
// temporada (lunes a domingo), no incremental: desmarcar resta solo y nada se
// duplica. Suma el XP de cada hábito/rutina completado en la semana + el XP extra
// (pociones, cofres) ganado dentro de la temporada.
@Injectable()
export class LeagueXpService {
  constructor(private readonly prisma: PrismaService) {}

  /** XP de un usuario entre dos instantes (días de completado + bonos). */
  async xpBetween(userId: string, startsAt: Date, endsAt: Date): Promise<number> {
    const from = maxDay(startsAt.toISOString().slice(0, 10), XP_START_DAY);
    const to = minDay(new Date(endsAt.getTime() - 1).toISOString().slice(0, 10), maxRewardDay());
    if (to < from) return 0;
    const [rows, bonus] = await Promise.all([
      this.prisma.completion.findMany({
        where: { userId, day: { gte: from, lte: to }, count: { gt: 0 } },
        select: { count: true, item: { select: { isHabit: true, date: true, targetType: true, targetCount: true } } },
      }),
      this.prisma.xpBonus.aggregate({
        where: { userId, createdAt: { gte: startsAt, lt: endsAt } },
        _sum: { delta: true },
      }),
    ]);
    let xp = 0;
    for (const c of rows) {
      const it = c.item;
      if (!it) continue;
      const veces = it.targetType === 'daily' && it.targetCount && it.targetCount > 1 ? it.targetCount : 1;
      if (c.count < veces) continue;
      xp += xpForKind(it.date ? 'event' : it.isHabit ? 'habit' : 'routine');
    }
    return xp + (bonus._sum.delta ?? 0);
  }

  /** Actualiza el XP del asiento en la liga global activa (si tiene). */
  async syncUser(userId: string): Promise<void> {
    const seat = await this.prisma.leagueParticipant.findFirst({
      where: { userId, isBot: false, group: { type: 'global', season: { status: 'active' } } },
      select: { id: true, group: { select: { season: { select: { startsAt: true, endsAt: true } } } } },
    });
    const season = seat?.group.season;
    if (!seat || !season) return;
    const xp = await this.xpBetween(userId, season.startsAt, season.endsAt);
    await this.prisma.leagueParticipant.update({ where: { id: seat.id }, data: { xp, lastSyncAt: new Date() } });
  }
}

const maxDay = (a: string, b: string) => (a > b ? a : b);
const minDay = (a: string, b: string) => (a < b ? a : b);
