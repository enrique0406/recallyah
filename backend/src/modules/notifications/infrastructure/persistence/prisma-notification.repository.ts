import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import { localDayRange } from '../../domain/tz';
import type {
  NotificationRepository,
  NotifStateEntity,
  NotifUserMeta,
  NotifUserMetaWithId,
  PendingEvent,
  WebPushSub,
} from '../../domain/notification.repository.port';
import type {
  CharacterId,
  GeckoNotification,
  NotificationCategory,
} from '../../domain/notification.types';

const EMPTY_STATE: NotifStateEntity = {
  variantCursor: {},
  pushesSentToday: 0,
  lastSlotDay: null,
};

function coerceCharacter(id: string | null): CharacterId {
  const ok = ['blue', 'purple', 'green', 'pink', 'yellow'];
  return id && ok.includes(id) ? (id as CharacterId) : 'default';
}

@Injectable()
export class PrismaNotificationRepository implements NotificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Una sola query con la metadata de todos: el cron descarta por zona horaria sin
  // volver a la base por cada usuario (ver el puerto).
  async allUserMeta(): Promise<NotifUserMetaWithId[]> {
    const rows = await this.prisma.user.findMany({
      select: { id: true, locale: true, timezone: true, characterId: true },
    });
    return rows.map((u) => ({
      userId: u.id,
      locale: u.locale,
      timezone: u.timezone,
      characterId: coerceCharacter(u.characterId),
    }));
  }

  async getUserMeta(userId: string): Promise<NotifUserMeta | null> {
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { locale: true, timezone: true, characterId: true },
    });
    if (!u) return null;
    return {
      locale: u.locale,
      timezone: u.timezone,
      characterId: coerceCharacter(u.characterId),
    };
  }

  async getState(userId: string): Promise<NotifStateEntity> {
    const row = await this.prisma.notificationState.findUnique({ where: { userId } });
    if (!row) return { ...EMPTY_STATE };
    return {
      variantCursor:
        (row.variantCursor as Partial<Record<NotificationCategory, number>>) ?? {},
      pushesSentToday: row.pushesSentToday,
      lastSlotDay: row.lastSlotDay,
    };
  }

  async saveState(userId: string, state: NotifStateEntity): Promise<void> {
    const variantCursor = state.variantCursor as Prisma.InputJsonValue;
    await this.prisma.notificationState.upsert({
      where: { userId },
      create: {
        userId,
        variantCursor,
        pushesSentToday: state.pushesSentToday,
        lastSlotDay: state.lastSlotDay,
      },
      update: {
        variantCursor,
        pushesSentToday: state.pushesSentToday,
        lastSlotDay: state.lastSlotDay,
      },
    });
  }

  async recordEvent(
    userId: string,
    notif: GeckoNotification,
    characterId: CharacterId,
    slotKey: string | null = null,
  ): Promise<string | null> {
    const variant = notif.i18nKey.split('.').pop() ?? '';
    try {
      const row = await this.prisma.notificationEvent.create({
        data: {
          userId,
          category: notif.category,
          variant,
          characterId: characterId === 'default' ? null : characterId,
          i18nKey: notif.i18nKey,
          // Foto para analítica: el feed NO la lee, recalcula (ver revalidador).
          params: notif.params as Prisma.InputJsonValue,
          subjectItemId: notif.subjectItemId ?? null,
          slotKey,
        },
        select: { id: true },
      });
      return row.id;
    } catch (e) {
      // Otro poll simultáneo ya creó el evento de este slot: no es un error.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        return null;
      }
      throw e;
    }
  }

  // El día es LOCAL del usuario, pero `sentAt` está en UTC: la ventana hay que
  // traducirla con su timezone. Antes esto hacía `${day}T00:00:00.000Z` y no
  // ponía tope: en UTC-6, todo lo enviado después de las 18:00 local caía dentro
  // de la ventana de dos días seguidos y el usuario lo veía repetido al día
  // siguiente (y los avisos de la tarde salen 19:00–21:00, o sea: siempre).
  async listPendingToday(userId: string, day: string, timezone: string): Promise<PendingEvent[]> {
    const { start, end } = localDayRange(day, timezone);
    const rows = await this.prisma.notificationEvent.findMany({
      where: {
        userId,
        openedAt: null,
        supersededAt: null,
        pushedAt: null,
        sentAt: { gte: start, lt: end },
      },
      orderBy: { sentAt: 'asc' },
    });
    return rows.map((r) => ({
      id: r.id,
      category: r.category as NotificationCategory,
      variant: r.variant,
      characterId: coerceCharacter(r.characterId),
      i18nKey: r.i18nKey,
      params: (r.params as Record<string, string | number>) ?? {},
      subjectItemId: r.subjectItemId ?? null,
    }));
  }

  async markOpened(userId: string, eventId: string): Promise<void> {
    await this.prisma.notificationEvent.updateMany({
      where: { id: eventId, userId, openedAt: null },
      data: { openedAt: new Date() },
    });
  }

  async supersedeEvent(userId: string, eventId: string): Promise<void> {
    await this.prisma.notificationEvent.updateMany({
      where: { id: eventId, userId, supersededAt: null },
      data: { supersededAt: new Date() },
    });
  }

  async markPushed(userId: string, eventId: string): Promise<void> {
    await this.prisma.notificationEvent.updateMany({
      where: { id: eventId, userId, pushedAt: null },
      data: { pushedAt: new Date() },
    });
  }

  async getUnlockedSkins(userId: string): Promise<string[]> {
    const rows = await this.prisma.userSkin.findMany({
      where: { userId },
      select: { skin: true },
    });
    return rows.map((r) => r.skin);
  }

  async unlockSkin(userId: string, skin: string): Promise<void> {
    // Idempotente: si ya existe no se toca (jamás se pierde ni se duplica).
    await this.prisma.userSkin.upsert({
      where: { userId_skin: { userId, skin } },
      create: { userId, skin },
      update: {},
    });
  }

  async saveSubscription(userId: string, sub: WebPushSub): Promise<void> {
    // Upsert por endpoint: si el mismo navegador re-suscribe, actualiza claves
    // y dueño (por si cambió de cuenta en ese navegador).
    await this.prisma.pushSubscription.upsert({
      where: { endpoint: sub.endpoint },
      create: { userId, endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
      update: { userId, p256dh: sub.p256dh, auth: sub.auth },
    });
  }

  async deleteSubscription(endpoint: string): Promise<void> {
    await this.prisma.pushSubscription.deleteMany({ where: { endpoint } });
  }

  async getSubscriptions(userId: string): Promise<WebPushSub[]> {
    const rows = await this.prisma.pushSubscription.findMany({
      where: { userId },
      select: { endpoint: true, p256dh: true, auth: true },
    });
    return rows;
  }

  async savePushToken(userId: string, token: string, platform: string): Promise<void> {
    // Upsert por token: si el mismo dispositivo re-registra, actualiza dueño y
    // plataforma (por si cambió de cuenta en ese dispositivo).
    await this.prisma.pushToken.upsert({
      where: { token },
      create: { userId, token, platform },
      update: { userId, platform },
    });
  }

  async deletePushToken(token: string): Promise<void> {
    await this.prisma.pushToken.deleteMany({ where: { token } });
  }

  async getPushTokens(userId: string): Promise<string[]> {
    const rows = await this.prisma.pushToken.findMany({
      where: { userId },
      select: { token: true },
    });
    return rows.map((r) => r.token);
  }
}
