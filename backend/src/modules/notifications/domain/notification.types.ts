// Tipos del motor de notificaciones del gecko. El decider es PURO: recibe un
// UserHabitContext y devuelve qué notificación toca (o null). El caller arma el
// contexto, persiste el cursor de variantes y el cap diario.

export type NotificationCategory =
  | 'morning'
  | 'streak_saver'
  | 'milestone'
  | 'weekly'
  | 'evolution'
  | 'winback'
  | 'skin_teaser'
  | 'skin_unlock';

// Voz del copy (personaje asignado al usuario al registrarse). 'default' es el
// fallback del catálogo i18n.
export type CharacterId = 'blue' | 'purple' | 'green' | 'pink' | 'yellow' | 'default';

export const CHARACTER_IDS: CharacterId[] = ['blue', 'purple', 'green', 'pink', 'yellow'];

export interface UserHabitContext {
  userId: string;
  locale: 'es' | 'en';
  timezone: string; // ej. 'America/Costa_Rica'
  streak: number; // días de racha activa (la mejor entre hábitos)
  doneToday: number;
  totalToday: number;
  completedBeforeNoon: boolean;
  pointsToNextPhase: number;
  phaseThreshold: number; // tamaño de la fase actual (para el 15%)
  nextPhaseLabel: string;
  daysAbsent: number; // días sin abrir la app
  milestoneReachedYesterday: number | null; // 3,7,14,30,60,100,365 o null
  characterId: CharacterId;
  daysToNextSkin: number | null; // null si ya tiene todos
  nextSkinName: string | null;
  skinUnlockedYesterday: string | null;
  pushesSentToday: number;
  topPendingHabit: string | null;
  weeklyDone: number;
  weeklyTotal: number;
  // índice de rotación por categoría, persistido en BD
  variantCursor: Partial<Record<NotificationCategory, number>>;
}

export interface GeckoNotification {
  category: NotificationCategory;
  i18nKey: string; // ej. 'notifications.streak_saver.v3'
  params: Record<string, string | number>;
}

export const MILESTONES = [3, 7, 14, 30, 60, 100, 365] as const;

// Umbrales de racha (días) que desbloquean un skin. Regla §5 del brief.
export const SKIN_THRESHOLDS = [7, 14, 30, 60, 100, 365] as const;

// Nombre visible del skin por umbral. Ajustable según arte final.
export const SKIN_NAMES: Record<number, string> = {
  7: 'explorador',
  14: 'aventurero',
  30: 'campeón',
  60: 'leyenda',
  100: 'maestro',
  365: 'inmortal',
};

export const VARIANT_POOLS: Record<string, number> = {
  morning: 5,
  streak_saver: 5,
  evolution: 3,
  skin_teaser: 2,
};
