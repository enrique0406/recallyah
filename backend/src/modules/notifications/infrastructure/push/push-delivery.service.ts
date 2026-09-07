import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as webpush from 'web-push';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from '../../domain/notification.repository.port';
import { resolvePushCopy } from '../../domain/push-copy';
import type { CharacterId, GeckoNotification } from '../../domain/notification.types';

// Transporte Web Push (VAPID). Resuelve el copy del catálogo y envía la
// notificación a todas las suscripciones del usuario. Las suscripciones muertas
// (404/410) se borran solas.
@Injectable()
export class PushDeliveryService {
  private readonly logger = new Logger(PushDeliveryService.name);
  private readonly publicKey: string;
  private readonly enabled: boolean;

  constructor(
    config: ConfigService,
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repo: NotificationRepository,
  ) {
    this.publicKey = config.get<string>('VAPID_PUBLIC_KEY') ?? '';
    const priv = config.get<string>('VAPID_PRIVATE_KEY') ?? '';
    const subject = config.get<string>('VAPID_SUBJECT') ?? 'mailto:admin@recallyah.app';
    this.enabled = Boolean(this.publicKey && priv);
    if (this.enabled) {
      webpush.setVapidDetails(subject, this.publicKey, priv);
    } else {
      this.logger.warn('VAPID no configurado: Web Push deshabilitado.');
    }
  }

  getPublicKey(): string {
    return this.publicKey;
  }

  // Devuelve true si el usuario tenía al menos una suscripción a la que enviar
  // (para que el feed in-app no muestre además el toast del mismo evento).
  async sendToUser(
    userId: string,
    notif: GeckoNotification,
    characterId: CharacterId,
    locale: string | null | undefined,
    eventId?: string,
  ): Promise<boolean> {
    if (!this.enabled) return false;
    const subs = await this.repo.getSubscriptions(userId);
    if (subs.length === 0) return false;

    const copy = resolvePushCopy(notif.category, notif.i18nKey, notif.params, characterId, locale);
    const payload = JSON.stringify({
      title: copy.title,
      body: copy.body,
      category: notif.category,
      eventId: eventId ?? null,
    });

    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload,
          );
        } catch (e) {
          const status = (e as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) {
            await this.repo.deleteSubscription(s.endpoint); // suscripción muerta
          } else {
            this.logger.warn(`push falló (${status ?? '?'}) a ${userId}: ${String(e)}`);
          }
        }
      }),
    );
    return true;
  }
}
