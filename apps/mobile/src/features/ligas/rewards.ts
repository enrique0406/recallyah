export type PodiumPlace = 1 | 2 | 3;

export interface LigaPodiumPayout {
  place: PodiumPlace;
  geckcoin: number;
  gcoin: number;
}

// Espejo de backend/src/modules/ligas/domain/league-rewards.ts.
// Bronce: 1º 10 geckcoin + 10 gcoin, 2º 25, 3º 10. Cada liga más alta +2.
const BRONZE = {
  1: { geckcoin: 10, gcoin: 10 },
  2: { geckcoin: 25, gcoin: 0 },
  3: { geckcoin: 10, gcoin: 0 },
} as const;
const STEP = 2;

export function globalPodiumTable(tier: number): LigaPodiumPayout[] {
  const extra = STEP * Math.max(0, Math.trunc(tier || 1) - 1);
  return ([1, 2, 3] as const).map((place) => {
    const base = BRONZE[place];
    return {
      place,
      geckcoin: base.geckcoin + extra,
      gcoin: base.gcoin > 0 ? base.gcoin + extra : 0,
    };
  });
}
