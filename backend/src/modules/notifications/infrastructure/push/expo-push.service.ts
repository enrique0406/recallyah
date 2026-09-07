import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Expo, type ExpoPushMessage, type ExpoPushTicket } from 'expo-server-sdk';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from '../../domain/notification.repository.port';
import { resolvePushCopy } from '../../domain/push-copy';
import type { CharacterId, GeckoNotification } from '../../domain/notification.types';

// Transporte de push NATIVO (Expo). Resuelve el copy del catálogo (el mismo que
// usa el Web Push) y lo manda a todos los tokens Expo del usuario, en chunks.
// Los tokens muertos (DeviceNotRegistered) se borran solos.
//
// EXPO_ACCESS_TOKEN es opcional: solo hace falta si activaste "Enhanced Security
// for Push Notifications" en Expo. Sin él, el push igual funciona.
@Injectable()
export class ExpoPushService {
  private readonly logger = new Logger(ExpoPushService.name);
  private readonly expo: Expo;

  constructor(
    config: ConfigService,
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repo: NotificationRepository,
  ) {
    const accessToken = config.get<string>('EXPO_ACCESS_TOKEN') || undefined;
    this.expo = new Expo({ accessToken });
  }

  // Devuelve true si había al menos un dispositivo al que mandar (para que el
  // feed in-app no muestre además el toast del mismo evento).
  async sendToUser(
    userId: string,
    notif: GeckoNotification,
    characterId: CharacterId,
    locale: string | null | undefined,
    eventId?: string,
  ): Promise<boolean> {
    const tokens = await this.repo.getPushTokens(userId);
    if (tokens.length === 0) return false;

    // Descarta tokens con formato inválido (y limpia los que quedaron sueltos).
    const valid: string[] = [];
    for (const t of tokens) {
      if (Expo.isExpoPushToken(t)) valid.push(t);
      else await this.repo.deletePushToken(t);
    }
    if (valid.length === 0) return false;

    const copy = resolvePushCopy(notif.category, notif.i18nKey, notif.params, characterId, locale);
    const messages: ExpoPushMessage[] = valid.map((to) => ({
      to,
      title: copy.title,
      body: copy.body,
      sound: 'default',
      data: { category: notif.category, eventId: eventId ?? null },
    }));

    // chunkPushNotifications respeta el límite de Expo por request.
    const chunks = this.expo.chunkPushNotifications(messages);
    for (const chunk of chunks) {
      try {
        const tickets = await this.expo.sendPushNotificationsAsync(chunk);
        await this.handleTickets(chunk, tickets);
      } catch (e) {
        this.logger.warn(`push Expo falló a ${userId}: ${String(e)}`);
      }
    }
    return true;
  }

  // Un token que Expo reporta como DeviceNotRegistered (app desinstalada) se
  // borra para no seguir intentándolo. tickets[] mantiene el orden de chunk[].
  private async handleTickets(
    chunk: ExpoPushMessage[],
    tickets: ExpoPushTicket[],
  ): Promise<void> {
    for (let i = 0; i < tickets.length; i++) {
      const ticket = tickets[i];
      if (ticket.status !== 'error') continue;
      const msg = chunk[i];
      const to = Array.isArray(msg?.to) ? msg.to[0] : msg?.to;
      if (ticket.details?.error === 'DeviceNotRegistered' && typeof to === 'string') {
        await this.repo.deletePushToken(to);
      } else {
        this.logger.warn(`ticket Expo con error: ${ticket.details?.error ?? ticket.message}`);
      }
    }
  }
}
