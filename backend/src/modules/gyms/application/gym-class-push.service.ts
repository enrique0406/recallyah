import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Expo, type ExpoPushMessage } from 'expo-server-sdk';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { esInstanciaDeCron } from '../../../core/domain/cluster';
import { classWhen } from '../domain/class-text';

// Avisos de las clases del gimnasio por push nativo (Expo). Texto propio del gym
// (no pasa por el catálogo del gecko): título = nombre del gimnasio. Los tokens
// muertos se borran solos. Además corre el barrido que manda el recordatorio a
// quien se apuntó, X minutos antes de la clase.
@Injectable()
export class GymClassPushService {
  private readonly logger = new Logger(GymClassPushService.name);
  private readonly expo: Expo;

  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.expo = new Expo({ accessToken: config.get<string>('EXPO_ACCESS_TOKEN') || undefined });
  }

  async sendToUsers(userIds: string[], msg: { title: string; body: string; classId: string }): Promise<number> {
    if (userIds.length === 0) return 0;
    const rows = await this.prisma.pushToken.findMany({ where: { userId: { in: userIds } }, select: { token: true } });
    const valid: string[] = [];
    for (const r of rows) {
      if (Expo.isExpoPushToken(r.token)) valid.push(r.token);
      else await this.prisma.pushToken.deleteMany({ where: { token: r.token } });
    }
    const messages: ExpoPushMessage[] = valid.map((to) => ({
      to,
      title: msg.title,
      body: msg.body,
      sound: 'default',
      data: { type: 'gym-class', classId: msg.classId },
    }));
    let sent = 0;
    for (const chunk of this.expo.chunkPushNotifications(messages)) {
      try {
        const tickets = await this.expo.sendPushNotificationsAsync(chunk);
        for (let i = 0; i < tickets.length; i++) {
          const t = tickets[i];
          if (t.status === 'ok') sent++;
          else if (t.details?.error === 'DeviceNotRegistered') {
            const to = chunk[i].to;
            if (typeof to === 'string') await this.prisma.pushToken.deleteMany({ where: { token: to } });
          }
        }
      } catch (e) {
        this.logger.warn(`push de clase falló: ${String(e)}`);
      }
    }
    return sent;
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
