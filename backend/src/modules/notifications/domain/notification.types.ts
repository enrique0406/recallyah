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
  | 'skin_unlock'
  // Avisos personalizados de la tarde:
  | 'habit_counter' // "te faltan 4 vasos de agua"
  | 'day_end'; // "quedan 3 horas y te faltan 2 hábitos"

// Voz del copy (personaje asignado al usuario al registrarse). 'default' es el
// fallback del catálogo i18n.
export type CharacterId = 'blue' | 'purple' | 'green' | 'pink' | 'yellow' | 'default';

export const CHARACTER_IDS: CharacterId[] = ['blue', 'purple', 'green', 'pink', 'yellow'];

// Idiomas que tienen catálogo de copys propio (ver push-copy.ts). Cualquier otro
// valor de `User.locale` cae a español al resolver el copy. Mismos 5 códigos que
// ya usa el móvil (i18n/config.ts) y el extractor de IA (item-extractor.service).
export type SupportedLocale = 'es' | 'en' | 'fr' | 'de' | 'pt-BR';
export const SUPPORTED_LOCALES: SupportedLocale[] = ['es', 'en', 'fr', 'de', 'pt-BR'];

export function normalizeLocale(locale: string | null | undefined): SupportedLocale {
  return (SUPPORTED_LOCALES as string[]).includes(locale ?? '')
    ? (locale as SupportedLocale)
    : 'es';
}

export interface UserHabitContext {
  userId: string;
  locale: SupportedLocale;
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
  localHour: number; // hora local del usuario (0..23)
  // Geckos de la colección (mago/ninja/princesa). Se desbloquean por PUNTOS
  // (GECKO_SPAN cada uno), no por racha: es lo que el usuario ve en la app.
  pointsToNextGecko: number | null; // null si ya los tiene todos
  nextGeckoName: string | null; // etiqueta visible del próximo, ej. 'Mago'
  geckoUnlocked: string | null; // recién desbloqueado (nunca el de nacimiento)
  pushesSentToday: number;
  topPendingHabit: string | null;
  topPendingHabitId: string | null;
  pendingToday: number; // hábitos de hoy sin completar
  // Hábito con contador (varias veces al día) que quedó a medias, si hay.
  counterHabit: { itemId: string; habit: string; done: number; target: number } | null;
  weeklyDone: number;
  weeklyTotal: number;
  // índice de rotación por categoría, persistido en BD
  variantCursor: Partial<Record<NotificationCategory, number>>;
}

// Avance de un hábito que toca HOY, indexado por id. Lo usa el revalidador para
// recomputar `habit_counter` / `streak_saver` contra el estado vivo y descartar
// el aviso si el hábito se borró, se archivó o ya se completó.
export interface DueHabitInfo {
  text: string;
  isCounter: boolean; // target diario > 1
  target: number; // veces/día objetivo (1 si no es contador)
  done: number; // veces hechas hoy
  doneFully: boolean;
}

export interface GeckoNotification {
  category: NotificationCategory;
  i18nKey: string; // ej. 'notifications.streak_saver.v3'
  params: Record<string, string | number>;
  // Hábito al que se refiere el aviso, si aplica. Se persiste en el evento para
  // poder revalidarlo cuando el feed lo muestre minutos u horas después.
  subjectItemId?: string;
}

export const MILESTONES = [3, 7, 14, 30, 60, 100, 365] as const;

// Techo de avisos por día local: el gecko no es un spammer. Lo aplica el decider
// (corta la decisión) y TAMBIÉN NotificationsService ANTES de armar el contexto,
// para no pagar 6 queries + el historial de completions en un slot que ya no
// puede enviar nada.
export const MAX_PUSHES_PER_DAY = 2;

// Colección de geckos: se desbloquean por PUNTOS acumulados, uno detrás de otro
// (espejo de `unlockedGeckoCount` en el front, domain/pet.ts). El primero es el
// que nace: no se celebra como desbloqueo.
export const GECKO_SPAN = 2700; // puntos para completar un gecko
export const GECKO_COUNT = 3;

// Etiqueta visible de cada gecko.
export const GECKO_LABELS: Record<string, string> = {
  princesa: 'Princesa',
  mago: 'Mago',
  ninja: 'Ninja',
};

// Orden de la colección tras el que nace (espejo de GECKO_SEQUENCE del front).
export const GECKO_SEQUENCE = ['princesa', 'mago', 'ninja'] as const;

// A cuántos puntos del próximo gecko se avisa ("ya casi").
export const GECKO_TEASER_POINTS = 20;

// Hora local a partir de la cual el aviso de fin de día tiene sentido.
export const DAY_END_FROM_HOUR = 19;

export const VARIANT_POOLS: Record<string, number> = {
  morning: 5,
  streak_saver: 5,
  evolution: 3,
  skin_teaser: 2,
  habit_counter: 3,
  day_end: 3,
};
