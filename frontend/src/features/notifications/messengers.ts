// Mapa de mensajeros: qué gecko entrega cada categoría (avatar + color), y el
// sprite PNG de cada uno. Tabla §2 del brief.
//
// Los 5 geckos de color viven en la sección de Hábitos (assets/habitosGecko);
// el 6.º ('general', azul colgado del borde) es exclusivo de skins.
import lagarto1 from '@/assets/habitosGecko/lagarto-1.png'; // azul · libreta (Memo)
import lagarto2 from '@/assets/habitosGecko/lagarto-2.png'; // amarillo · soñador (Miel)
import lagarto3 from '@/assets/habitosGecko/lagarto-3.png'; // verde · estrellas (Chispa)
import lagarto4 from '@/assets/habitosGecko/lagarto-4.png'; // rosa/coral · medalla (Coral)
import lagarto5 from '@/assets/habitosGecko/lagarto-5.png'; // morado · musculoso (Rocko)
import geckoGeneral from '@/assets/notifications/gecko-general.png'; // azul · colgado del borde
import type { GeckoMessenger, NotificationCategory } from './types';

export const MESSENGER_SPRITE: Record<GeckoMessenger, string> = {
  blue: lagarto1,
  yellow: lagarto2,
  green: lagarto3,
  pink: lagarto4,
  purple: lagarto5,
  general: geckoGeneral,
};

// Color de marca por mensajero (para usos fuera del CSS, ej. push nativo).
export const MESSENGER_COLOR: Record<GeckoMessenger, string> = {
  blue: '#5386F1',
  yellow: '#F5B53F',
  green: '#58C24A',
  pink: '#EF5A78',
  purple: '#9B59D0',
  general: '#53C3F1',
};

// Quién entrega cada categoría. Las dos categorías de skins usan 'general' y se
// pintan en la variante "corner" (colgado del borde derecho).
const CATEGORY_MESSENGER: Record<NotificationCategory, GeckoMessenger> = {
  morning: 'yellow',
  streak_saver: 'purple',
  milestone: 'green',
  weekly: 'blue',
  evolution: 'pink',
  winback: 'yellow',
  skin_teaser: 'general',
  skin_unlock: 'general',
  habit_counter: 'blue',
  day_end: 'purple',
};

export function messengerFor(category: NotificationCategory): GeckoMessenger {
  return CATEGORY_MESSENGER[category];
}

export function isCornerCategory(category: NotificationCategory): boolean {
  return category === 'skin_teaser' || category === 'skin_unlock';
}
