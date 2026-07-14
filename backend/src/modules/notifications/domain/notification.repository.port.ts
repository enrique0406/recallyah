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

export type NotifUserMetaWithId = NotifUserMeta & { userId: string };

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
  // Metadata de TODOS los usuarios, en UNA query (para el barrido horario).
  //
  // Antes el cron pedía los ids y después la metadata de a uno: un N+1 que con
  // 5.000 usuarios eran 5.001 queries por hora, la mayoría solo para descubrir que
  // el usuario ni siquiera está en franja. La zona horaria es justamente lo que
  // hace falta para descartarlo, así que viene en la misma pasada.
  allUserMeta(): Promise<NotifUserMetaWithId[]>;
  getUserMeta(userId: string): Promise<NotifUserMeta | null>;

  getState(userId: string): Promise<NotifStateEntity>;
  saveState(userId: string, state: NotifStateEntity): Promise<void>;

  // Persiste el evento entregado y devuelve su id.
  recordEvent(
    userId: string,
    notif: GeckoNotification,
    characterId: CharacterId,
  ): Promise<string>;

  // Eventos no abiertos del día LOCAL del usuario (para el feed in-app). La
  // timezone es obligatoria: `sentAt` es UTC y el día es local, así que sin ella
  // la ventana se corre (ver localDayRange).
  listPendingToday(userId: string, day: string, timezone: string): Promise<PendingEvent[]>;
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
