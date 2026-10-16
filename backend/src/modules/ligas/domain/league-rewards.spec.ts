import { globalPodiumTable, isPayablePodiumSeat, leaguePodiumChestKey, podiumPayout } from './league-rewards';

describe('league-rewards (cofres, Oscar 15 oct)', () => {
  it('1º = 2 morados, 2º = 1 morado, 3º = 1 común', () => {
    expect(podiumPayout(1)).toEqual({ place: 1, morado: 2, comun: 0 });
    expect(podiumPayout(2)).toEqual({ place: 2, morado: 1, comun: 0 });
    expect(podiumPayout(3)).toEqual({ place: 3, morado: 0, comun: 1 });
  });

  it('la tabla del podio tiene los 3 puestos en orden', () => {
    expect(globalPodiumTable().map((p) => p.place)).toEqual([1, 2, 3]);
  });

  it('clave idempotente por temporada, puesto y cofre', () => {
    expect(leaguePodiumChestKey('s1', 1, 0)).toBe('liga:s1:1:0');
    expect(leaguePodiumChestKey('s1', 1, 1)).not.toBe(leaguePodiumChestKey('s1', 1, 0));
  });

  it('un bot en el podio no cobra', () => {
    expect(isPayablePodiumSeat({ userId: null, isBot: true })).toBe(false);
    expect(isPayablePodiumSeat({ userId: 'u1', isBot: false })).toBe(true);
    expect(isPayablePodiumSeat(null)).toBe(false);
  });
});
