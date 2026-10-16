// Premios del podio de la liga GLOBAL (Oscar, 15 oct 2026): en COFRES.
//   1º = 2 cofres morados · 2º = 1 cofre morado · 3º = 1 cofre común · resto nada.
// Iguales en todos los rangos. Grupos privados no premian.

export type PodiumPlace = 1 | 2 | 3;

export interface PodiumPayout {
  place: PodiumPlace;
  morado: number;
  comun: number;
}

export const PODIUM_CHESTS: Record<PodiumPlace, { morado: number; comun: number }> = {
  1: { morado: 2, comun: 0 },
  2: { morado: 1, comun: 0 },
  3: { morado: 0, comun: 1 },
};

export function podiumPayout(place: PodiumPlace): PodiumPayout {
  return { place, ...PODIUM_CHESTS[place] };
}

export function globalPodiumTable(): PodiumPayout[] {
  return ([1, 2, 3] as const).map(podiumPayout);
}

/** Clave idempotente de cada cofre del podio (cerrar dos veces no duplica). */
export function leaguePodiumChestKey(seasonId: string, place: PodiumPlace, n: number): string {
  return `liga:${seasonId}:${place}:${n}`;
}

/** Un puesto del podio solo paga si lo ocupa una persona real. Un bot lo anula. */
export function isPayablePodiumSeat(row: {
  userId: string | null;
  isBot: boolean;
} | null | undefined): row is { userId: string; isBot: false } {
  return !!row && !row.isBot && typeof row.userId === 'string' && row.userId.length > 0;
}
