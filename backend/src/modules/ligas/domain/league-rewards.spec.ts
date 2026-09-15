import {
  extraForTier,
  globalPodiumTable,
  isPayablePodiumSeat,
  leaguePodiumKey,
  podiumPayout,
} from './league-rewards';

describe('podio de ligas globales', () => {
  it('Bronce: 1º 10+10, 2º 25, 3º 10', () => {
    expect(globalPodiumTable(1)).toEqual([
      { place: 1, geckcoin: 10, gcoin: 10 },
      { place: 2, geckcoin: 25, gcoin: 0 },
      { place: 3, geckcoin: 10, gcoin: 0 },
    ]);
  });

  it('cada liga más alta suma 2 a las cifras que no son cero', () => {
    expect(extraForTier(1)).toBe(0);
    expect(extraForTier(2)).toBe(2);
    expect(extraForTier(5)).toBe(8);
    expect(podiumPayout(2, 1)).toEqual({ place: 1, geckcoin: 12, gcoin: 12 });
    expect(podiumPayout(2, 2)).toEqual({ place: 2, geckcoin: 27, gcoin: 0 });
    expect(podiumPayout(5, 1)).toEqual({ place: 1, geckcoin: 18, gcoin: 18 });
    expect(podiumPayout(5, 3)).toEqual({ place: 3, geckcoin: 18, gcoin: 0 });
  });

  it('la clave de idempotencia separa temporada, usuario y moneda', () => {
    expect(leaguePodiumKey('s1', 'u1', 'geckcoin')).toBe('league-podium:s1:u1:geckcoin');
    expect(leaguePodiumKey('s1', 'u1', 'gcoin')).toBe('league-podium:s1:u1:gcoin');
  });

  it('un puesto del podio solo paga si es una persona real', () => {
    expect(isPayablePodiumSeat({ userId: 'u1', isBot: false })).toBe(true);
    expect(isPayablePodiumSeat({ userId: null, isBot: true })).toBe(false);
    expect(isPayablePodiumSeat({ userId: 'u1', isBot: true })).toBe(false);
    expect(isPayablePodiumSeat({ userId: '', isBot: false })).toBe(false);
    expect(isPayablePodiumSeat(undefined)).toBe(false);
  });
});
