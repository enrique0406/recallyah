// Tipos del sistema de notificaciones del gecko (in-app).

export type NotificationCategory =
  | 'morning'
  | 'streak_saver'
  | 'milestone'
  | 'weekly'
  | 'evolution'
  | 'winback'
  | 'skin_teaser'
  | 'skin_unlock'
  // Avisos personalizados de la tarde.
  | 'habit_counter'
  | 'day_end';

// Voz del copy (personaje asignado al usuario al registrarse). 'default' es el
// fallback cuando ese personaje no tiene variante para la categoría/clave.
export type CharacterId = 'blue' | 'purple' | 'green' | 'pink' | 'yellow' | 'default';

// Mensajero que ENTREGA el toast (avatar + tinte). Se deriva de la categoría,
// no del personaje del usuario (ver §2 del brief). 'general' = gecko colgado
// del borde, reservado para las categorías de skins.
export type GeckoMessenger = 'blue' | 'purple' | 'green' | 'pink' | 'yellow' | 'general';

// Lo que decide el motor (backend o local). El front resuelve el copy con
// resolveCopy() contra el catálogo usando characterId, y el avatar con la
// tabla de mensajeros usando category.
export interface GeckoNotification {
  id?: string; // id del notification_event (para marcar abierto); opcional in-app
  category: NotificationCategory;
  i18nKey: string; // ej. 'notifications.streak_saver.v3'
  params: Record<string, string | number>;
  characterId?: CharacterId; // voz; default si falta
}

// Lo que necesita <GeckoToast> para pintarse.
export interface ResolvedToast {
  id: number;
  eventId?: string;
  category: NotificationCategory;
  messenger: GeckoMessenger;
  title: string;
  body: string;
  tag?: string;
  corner: boolean;
  sound: boolean;
  delay: number;
  leaving: boolean;
}
