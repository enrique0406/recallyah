import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { esInstanciaDeCron } from '../../../core/domain/cluster';
import { classWhen } from '../domain/class-text';
import { GymPushService } from './gym-push.service';

// Avisos de las clases del gimnasio por push nativo (Expo), usando el envío
// genérico de GymPushService. Además corre el barrido que manda el recordatorio
// a quien se apuntó, X minutos antes de la clase.
@Injectable()
export class GymClassPushService {
  private readonly logger = new Logger(GymClassPushService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: GymPushService,
  ) {}

  async sendToUsers(userIds: string[], msg: { title: string; body: string; classId: string }): Promise<number> {
    return this.push.sendToUsers(userIds, { title: msg.title, body: msg.body, data: { type: 'gym-class', classId: msg.classId } });
  }

  /** Cada 5 minutos: recordatorio a quien se apuntó y pidió que le avisen. */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async reminders(): Promise<void> {
    if (!esInstanciaDeCron()) return;
    try {
      const now = new Date();
      const horizon = new Date(now.getTime() + 24 * 3600 * 1000);
      const due = await this.prisma.gymClassResponse.findMany({
        where: {
          status: 'going',
          remindedAt: null,
          reminderMin: { not: null },
          gymClass: { status: 'published', startsAt: { gt: now, lte: horizon } },
        },
        include: { gymClass: { include: { gym: { select: { name: true, timezone: true } } } } },
      });
      for (const r of due) {
        const start = r.gymClass.startsAt.getTime();
        if (start - (r.reminderMin ?? 0) * 60000 > now.getTime()) continue; // todavía no toca
        const c = r.gymClass;
        const when = classWhen(c.startsAt, c.gym.timezone);
        const place = c.location ? ` · ${c.location}` : '';
        await this.sendToUsers([r.userId], { title: c.gym.name, body: `${c.title} empieza ${when.relativeTime(now)} (${when.time})${place}.`, classId: c.id });
        await this.prisma.gymClassResponse.update({ where: { id: r.id }, data: { remindedAt: new Date() } });
      }
    } catch (e) {
      this.logger.error(`recordatorios de clases: ${String(e)}`);
    }
  }
}
