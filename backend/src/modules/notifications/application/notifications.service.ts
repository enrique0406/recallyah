import { Inject, Injectable, Logger } from '@nestjs/common';
import { GeckoDeciderService } from '../domain/gecko-decider.service';
import { ContextBuilderService } from './context-builder.service';
import { PushDeliveryService } from '../infrastructure/push/push-delivery.service';
import { ExpoPushService } from '../infrastructure/push/expo-push.service';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
  type PendingEvent,
  type WebPushSub,
} from '../domain/notification.repository.port';
import type { GeckoNotification } from '../domain/notification.types';
import { localNow, slotForHour, isQuietHour, type Slot } from '../domain/tz';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly decider: GeckoDeciderService,
    private readonly builder: ContextBuilderService,
    private readonly push: PushDeliveryService,
    private readonly expoPush: ExpoPushService,
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repo: NotificationRepository,
  ) {}

  // Corre un slot para un usuario: arma contexto, persiste skins nuevos, decide
  // y (si hay algo) registra el evento + actualiza cursor/cap. Devuelve el id del
  // evento creado o null. Es el punto único que comparten scheduler y endpoint.
  async runSlotForUser(userId: string, slot: Slot, deliverPush = false): Promise<string | null> {
    const built = await this.builder.build(userId);
    if (!built) return null;
    const { ctx, newlyUnlockedSkins } = built;

    // Reset del cap diario si cambió el día local.
    const today = localNow(ctx.timezone).day;
    const state = await this.repo.getState(userId);
    if (state.lastSlotDay !== today) {
      ctx.pushesSentToday = 0;
    }

    const notif = this.pick(ctx, slot);

    // Los skins recién cruzados se persisten SIEMPRE (jamás se pierden), aunque
    // el slot no envíe nada. Se hace después de decidir para que el morning de
    // skin_unlock alcance a dispararse una vez.
    for (const skin of newlyUnlockedSkins) {
      await this.repo.unlockSkin(userId, skin);
    }

    if (!notif) return null;

    const eventId = await this.repo.recordEvent(userId, notif, ctx.characterId);
    await this.repo.saveState(userId, {
      variantCursor: ctx.variantCursor,
      pushesSentToday: ctx.pushesSentToday + 1,
      lastSlotDay: today,
    });
    // Solo el barrido del cron entrega push (el feed in-app no, para no duplicar
    // cuando el usuario ya está abriendo la app). Se entrega por ambos
    // transportes: Web Push (PWA) y Expo (nativo). Cada uno no-opera si el
    // usuario no tiene suscripciones/tokens de ese tipo.
    if (deliverPush) {
      await Promise.all([
        this.push.sendToUser(userId, notif, ctx.characterId, eventId),
        this.expoPush.sendToUser(userId, notif, ctx.characterId, eventId),
      ]);
    }
    return eventId;
  }

  private pick(ctx: Parameters<GeckoDeciderService['decideMorningSlot']>[0], slot: Slot): GeckoNotification | null {
    switch (slot) {
      case 'morning':
        return this.decider.decideMorningSlot(ctx);
      case 'evening':
        return this.decider.decideEveningSlot(ctx);
      case 'weekly':
        return this.decider.decideWeeklySlot(ctx);
      default:
        return null;
    }
  }

  // Feed in-app: notificaciones del día sin abrir. Si no hay ninguna y la hora
  // local cae en un slot, computa ese slot al vuelo (así funciona sin push ni
  // cron corriendo) y vuelve a leer.
  //
  // forceSlot (SOLO dev): corre ese slot ignorando la ventana horaria y
  // reseteando el cap diario, para probar el flujo completo a cualquier hora.
  async getPending(userId: string, forceSlot?: Slot): Promise<PendingEvent[]> {
    const meta = await this.repo.getUserMeta(userId);
    if (!meta) return [];
    const now = localNow(meta.timezone);

    if (forceSlot) {
      // Resetea el cap del día para que cada disparo de prueba produzca algo
      // (la rotación de variantes se conserva para ver copys distintos).
      const state = await this.repo.getState(userId);
      await this.repo.saveState(userId, {
        variantCursor: state.variantCursor,
        pushesSentToday: 0,
        lastSlotDay: null,
      });
      try {
        await this.runSlotForUser(userId, forceSlot);
      } catch (e) {
        this.logger.warn(`getPending forceSlot falló para ${userId}: ${String(e)}`);
      }
      return this.repo.listPendingToday(userId, now.day);
    }

    let pending = await this.repo.listPendingToday(userId, now.day);
    if (pending.length === 0 && !isQuietHour(now.hour)) {
      const slot = slotForHour(now);
      if (slot) {
        try {
          await this.runSlotForUser(userId, slot);
          pending = await this.repo.listPendingToday(userId, now.day);
        } catch (e) {
          this.logger.warn(`getPending compute-now falló para ${userId}: ${String(e)}`);
        }
      }
    }
    return pending;
  }

  async markOpened(userId: string, eventId: string): Promise<void> {
    await this.repo.markOpened(userId, eventId);
  }

  // ---- Web Push ----
  vapidPublicKey(): string {
    return this.push.getPublicKey();
  }
  async subscribe(userId: string, sub: WebPushSub): Promise<void> {
    await this.repo.saveSubscription(userId, sub);
  }
  async unsubscribe(endpoint: string): Promise<void> {
    await this.repo.deleteSubscription(endpoint);
  }

  // ---- Push nativo (Expo) ----
  async savePushToken(userId: string, token: string, platform: string): Promise<void> {
    await this.repo.savePushToken(userId, token, platform);
  }
  async deletePushToken(token: string): Promise<void> {
    await this.repo.deletePushToken(token);
  }

  // Dev: envía un push de prueba YA a las suscripciones del usuario. Devuelve
  // cuántas suscripciones tiene (para feedback).
  async sendTestPush(userId: string): Promise<number> {
    const subs = await this.repo.getSubscriptions(userId);
    await this.push.sendToUser(
      userId,
      { category: 'milestone', i18nKey: 'notifications.milestone.d7', params: {} },
      'default',
    );
    return subs.length;
  }
}
