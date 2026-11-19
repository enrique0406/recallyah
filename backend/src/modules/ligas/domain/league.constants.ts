// Tope de un grupo global (reales + bots). Los privados no tienen este
// techo en producto, pero el schema no lo fuerza: lo aplica el use case.
export const LEAGUE_GROUP_CAP = 15;

// Primera división: todo usuario nuevo arranca acá.
export const BRONZE_TIER = 1;
export const BRONZE_NAME = 'Bronce';

// Multiplicador de la liga GLOBAL (Bronce x1.0 … Maestro x1.4). El cliente
// muestra el mismo chip; el sync es quien lo aplica de verdad. Amigos/privadas
// no lo usan: ahí el delta crudo mantiene la competencia entre conocidos.
// Fórmula: 1 + (tier - 1) * 0.1. Hay que mantenerla alineada con
// formatMultiplier en apps/mobile/app/(tabs)/ligas.tsx.
export const TIER_MULTIPLIER_STEP = 0.1;

export function tierMultiplier(tier: number): number {
  const safe = Number.isFinite(tier) ? Math.max(BRONZE_TIER, Math.trunc(tier)) : BRONZE_TIER;
  return 1 + (safe - 1) * TIER_MULTIPLIER_STEP;
}

export function applyTierMultiplier(seconds: number, tier: number): number {
  return Math.round(seconds * tierMultiplier(tier));
}

// Ventana de actividad para competir en la liga global: quien no abrió la app en
// los últimos N días NO se sienta (ni se vuelve a sentar) en un grupo; sus lugares
// los llenan bots. Al volver a usar la app entra a Bronce como recién llegado.
export const LEAGUE_ACTIVE_WINDOW_DAYS = 7;

// Cupos de ascenso / descenso por grupo.
export const LEAGUE_MOVE_SLOTS = 3;
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Horas recuperadas:
//   global  → se reinician al cerrar la temporada (se reasienta con 0).
//   private → NUNCA se reinician. Cada miembro acumula recoveredSeconds
//             desde que se unió a ese grupo, para siempre.
