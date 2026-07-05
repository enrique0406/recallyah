import type {
  CharacterId,
  GeckoNotification,
  NotificationCategory,
} from './notification.types';

export interface NotifStateEntity {
  variantCursor: Partial<Record<NotificationCategory, number>>;
  pushesSentToday: number;
  lastSlotDay: string | null;
}

export interface NotifUserMeta {
  locale: string;
  timezone: string;
  characterId: CharacterId;
}

export interface PendingEvent {
  id: string;
  category: NotificationCategory;
  variant: string;
  characterId: CharacterId;
  i18nKey: string;
  params: Record<string, string | number>;
}

// PUERTO de persistencia de notificaciones (estado/rotación, eventos, skins).
export interface NotificationRepository {
  // Ids de usuarios candidatos a recibir notificaciones (para el barrido horario).
  allUserIds(): Promise<string[]>;
  getUserMeta(userId: string): Promise<NotifUserMeta | null>;

  getState(userId: string): Promise<NotifStateEntity>;
  saveState(userId: string, state: NotifStateEntity): Promise<void>;

  // Persiste el evento entregado y devuelve su id.
  recordEvent(
    userId: string,
    notif: GeckoNotification,
    characterId: CharacterId,
  ): Promise<string>;

  // Eventos no abiertos del día (para el feed in-app).
  listPendingToday(userId: string, day: string): Promise<PendingEvent[]>;
  markOpened(userId: string, eventId: string): Promise<void>;

  // Skins: desbloqueados (nunca se borran).
  getUnlockedSkins(userId: string): Promise<string[]>;
  unlockSkin(userId: string, skin: string): Promise<void>;

  // Web Push: suscripciones del navegador (PWA).
  saveSubscription(userId: string, sub: WebPushSub): Promise<void>;
  deleteSubscription(endpoint: string): Promise<void>;
  getSubscriptions(userId: string): Promise<WebPushSub[]>;

  // Push nativo (Expo): tokens de dispositivos móviles.
  savePushToken(userId: string, token: string, platform: string): Promise<void>;
  deletePushToken(token: string): Promise<void>;
  getPushTokens(userId: string): Promise<string[]>;
}

export interface WebPushSub {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export const NOTIFICATION_REPOSITORY = Symbol('NOTIFICATION_REPOSITORY');
