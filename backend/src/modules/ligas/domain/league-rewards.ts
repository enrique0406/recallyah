import { BRONZE_TIER } from './league.constants';

// Recompensas del podio. SOLO ligas GLOBALES (Bronce…Maestro). Los grupos
// privados / amigos no pagan: ahí el ranking es entre conocidos, sin temporada.
//
// Bronce (tier 1):
//   1º  10 geckcoin + 10 gcoin
//   2º  25 geckcoin
//   3º  10 geckcoin
// Cada liga más alta suma PODIUM_TIER_STEP a cada cifra que no sea cero
// (Plata +2, Oro +4, Diamante +6, Maestro +8). El 1º sigue siendo el único
// que se lleva gcoin: es la moneda que se compra; se gana muy poco.

export type PodiumPlace = 1 | 2 | 3;

export interface PodiumPayout {
  place: PodiumPlace;
  geckcoin: number;
  gcoin: number;
}

export const BRONZE_PODIUM: Record<PodiumPlace, { geckcoin: number; gcoin: number }> = {
  1: { geckcoin: 10, gcoin: 10 },
  2: { geckcoin: 25, gcoin: 0 },
  3: { geckcoin: 10, gcoin: 0 },
};

export const PODIUM_TIER_STEP = 2;

export const REASON_LEAGUE_PODIUM = 'league_podium';

export function extraForTier(tier: number): number {
  const t = Number.isFinite(tier) ? Math.trunc(tier) : BRONZE_TIER;
  return PODIUM_TIER_STEP * Math.max(0, t - BRONZE_TIER);
}

export function podiumPayout(tier: number, place: PodiumPlace): PodiumPayout {
  const extra = extraForTier(tier);
  const base = BRONZE_PODIUM[place];
  return {
    place,
    geckcoin: base.geckcoin + extra,
    gcoin: base.gcoin > 0 ? base.gcoin + extra : 0,
  };
}

export function globalPodiumTable(tier: number): PodiumPayout[] {
  return ([1, 2, 3] as const).map((place) => podiumPayout(tier, place));
}

export function leaguePodiumKey(seasonId: string, userId: string, currency: 'geckcoin' | 'gcoin'): string {
  return `league-podium:${seasonId}:${userId}:${currency}`;
}

/** Un puesto del podio solo paga si lo ocupa una persona real. Un bot lo anula. */
export function isPayablePodiumSeat(row: {
  userId: string | null;
  isBot: boolean;
} | null | undefined): row is { userId: string; isBot: false } {
  return !!row && !row.isBot && typeof row.userId === 'string' && row.userId.length > 0;
}
