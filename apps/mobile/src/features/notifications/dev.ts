import type { GeckoNotification } from "./types";

// Muestras para probar el toast sin depender del motor (que solo emite si se
// cumplen las reglas: hábitos de hoy, racha, ausencia...). Calca `geckoDemo`
// de los helpers dev del web.
//
// Uso: poné EXPO_PUBLIC_GECKO_DEMO=<categoría> en apps/mobile/.env y reiniciá
// Metro. Solo corre en __DEV__. Sin `id`, así que tocar el toast no llama al
// backend.
export const DEMO_SAMPLES: Record<string, GeckoNotification> = {
  morning: {
    category: "morning",
    i18nKey: "notifications.morning.v1",
    params: { total: 4, streak: 6, habit: "estirar" },
  },
  streak_saver: {
    category: "streak_saver",
    i18nKey: "notifications.streak_saver.v1",
    params: { streak: 12, habit: "leer", done: 2, total: 3 },
  },
  milestone: {
    category: "milestone",
    i18nKey: "notifications.milestone.d7",
    params: {},
  },
  weekly: {
    category: "weekly",
    i18nKey: "notifications.weekly.high",
    params: { done: 18, total: 21 },
  },
  evolution: {
    category: "evolution",
    i18nKey: "notifications.evolution.v2",
    params: { points: 12, phase: 2 },
  },
  winback: {
    category: "winback",
    i18nKey: "notifications.winback.d3",
    params: { phase: "Ninja" },
  },
  // Avisos personalizados de la tarde (params calcados del decider backend).
  habit_counter: {
    category: "habit_counter",
    i18nKey: "notifications.habit_counter.v1",
    params: { habit: "tomar agua", done: 5, target: 9, remaining: 4 },
  },
  day_end: {
    category: "day_end",
    i18nKey: "notifications.day_end.v1",
    params: { pending: 3, done: 5, total: 8, hours: 4 },
  },
  skin_teaser: {
    category: "skin_teaser",
    i18nKey: "notifications.skin_teaser.v1",
    params: { points: 40, gecko: "el ninja" },
  },
  skin_unlock: {
    category: "skin_unlock",
    i18nKey: "notifications.skin_unlock.v1",
    params: { gecko: "El ninja" },
  },
};

// Orden del recorrido de `all`: primero las 8 normales, después las 2 de skins
// (variante `corner`, la que más se puede haber roto al portar el CSS).
const DEMO_ORDER = [
  "morning",
  "streak_saver",
  "habit_counter",
  "day_end",
  "milestone",
  "weekly",
  "evolution",
  "winback",
  "skin_teaser",
  "skin_unlock",
] as const;

/**
 * Plan de demo pedido por env (solo dev):
 *   - `all`            → las 10 categorías, una por vez (la siguiente aparece al
 *                        descartar la anterior).
 *   - `<categoría>`    → esa sola.
 *   - `1` / `true`     → milestone (tiene chip y color).
 * Devuelve null si no hay demo. Ninguna muestra trae `id`, así que tocarlas no
 * llama al backend.
 */
export function demoPlan(): GeckoNotification[] | null {
  if (!__DEV__) return null;
  const raw = process.env.EXPO_PUBLIC_GECKO_DEMO?.trim();
  if (!raw) return null;
  if (raw === "all") return DEMO_ORDER.map((c) => DEMO_SAMPLES[c]);
  if (raw === "1" || raw === "true") return [DEMO_SAMPLES.milestone];
  const one = DEMO_SAMPLES[raw];
  return one ? [one] : null;
}

export type ForcedSlot = "morning" | "evening" | "weekly";
const SLOTS: ForcedSlot[] = ["morning", "evening", "weekly"];

/**
 * Slot forzado por env (solo dev). Hace que el backend compute ese slot
 * ignorando la hora y el cap diario, así se puede probar el motor REAL sin
 * esperar a la mañana.
 *
 * OJO: cada pull con slot forzado crea un `notification_event` de verdad.
 * Usalo un rato y sacá la variable.
 */
export function forcedSlot(): ForcedSlot | undefined {
  if (!__DEV__) return undefined;
  const raw = process.env.EXPO_PUBLIC_GECKO_FORCE_SLOT?.trim() as ForcedSlot | undefined;
  return raw && SLOTS.includes(raw) ? raw : undefined;
}
