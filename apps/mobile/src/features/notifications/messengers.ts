import type { ImageSourcePropType } from "react-native";
import type { GeckoMessenger, NotificationCategory } from "./types";

// Mapa de mensajeros: qué gecko entrega cada categoría (avatar + color), y el
// sprite de cada uno. Calca `messengers.ts` del web.
//
// Los 5 geckos de color ya viven en el móvil (assets/motivational, mismos PNG
// que `habitosGecko` del web); el 6.º ('general', colgado del borde) es
// exclusivo de skins y hoy es un PLACEHOLDER (copia de lagarto1).
export const MESSENGER_SPRITE: Record<GeckoMessenger, ImageSourcePropType> = {
  blue: require("../../../assets/motivational/lagarto1.png"), // azul · libreta (Memo)
  yellow: require("../../../assets/motivational/lagarto2.png"), // amarillo · soñador (Miel)
  green: require("../../../assets/motivational/lagarto3.png"), // verde · estrellas (Chispa)
  pink: require("../../../assets/motivational/lagarto4.png"), // rosa/coral · medalla (Coral)
  purple: require("../../../assets/motivational/lagarto5.png"), // morado · musculoso (Rocko)
  general: require("../../../assets/notifications/gecko-general.png"), // colgado del borde
};

// Color de marca por mensajero (para usos fuera de los estilos, ej. push nativo).
export const MESSENGER_COLOR: Record<GeckoMessenger, string> = {
  blue: "#5386F1",
  yellow: "#F5B53F",
  green: "#58C24A",
  pink: "#EF5A78",
  purple: "#9B59D0",
  general: "#53C3F1",
};

// Quién entrega cada categoría. Las dos categorías de skins usan 'general' y se
// pintan en la variante "corner" (colgado del borde derecho).
const CATEGORY_MESSENGER: Record<NotificationCategory, GeckoMessenger> = {
  morning: "yellow",
  streak_saver: "purple",
  milestone: "green",
  weekly: "blue",
  evolution: "pink",
  winback: "yellow",
  skin_teaser: "general",
  skin_unlock: "general",
  habit_counter: "blue",
  day_end: "purple",
};

export function messengerFor(category: NotificationCategory): GeckoMessenger {
  return CATEGORY_MESSENGER[category];
}

export function isCornerCategory(category: NotificationCategory): boolean {
  return category === "skin_teaser" || category === "skin_unlock";
}
