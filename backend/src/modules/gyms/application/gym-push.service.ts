import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Expo, type ExpoPushMessage } from 'expo-server-sdk';
import { PrismaService } from '../../../shared/prisma/prisma.service';

// Push nativo (Expo) con texto propio del gym (no pasa por el catálogo del
// gecko): lo comparten el aviso de clases y el aviso de vencimiento de mensualidad.
@Injectable()
export class GymPushService {
  private readonly logger = new Logger(GymPushService.name);
  private readonly expo: Expo;

  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.expo = new Expo({ accessToken: config.get<string>('EXPO_ACCESS_TOKEN') || undefined });
  }

  async sendToUsers(userIds: string[], msg: { title: string; body: string; data: Record<string, unknown> }): Promise<number> {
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
      data: msg.data,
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
        this.logger.warn(`push de gym falló: ${String(e)}`);
      }
    }
    return sent;
  }
}
