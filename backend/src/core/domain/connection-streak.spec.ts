// Paridad con recallyah/frontend/src/domain/pet.ts (connectionStreak): misma
// fórmula, para que el backoffice muestre el mismo número que ve el usuario.
import { connectionStreak } from './connection-streak';
import { addDays, toDayKey } from './dates';

function diasAtras(n: number): string {
  return toDayKey(addDays(new Date(), -n));
}

describe('connectionStreak', () => {
  it('sin días registrados: 0', () => {
    expect(connectionStreak([])).toBe(0);
  });

  it('conectado hoy y los 2 días previos: racha de 3', () => {
    expect(connectionStreak([diasAtras(0), diasAtras(1), diasAtras(2)])).toBe(3);
  });

  it('no conectado hoy pero sí ayer y antes: sigue contando (arranca desde ayer)', () => {
    expect(connectionStreak([diasAtras(1), diasAtras(2), diasAtras(3)])).toBe(3);
  });

  it('un hueco corta la racha', () => {
    // hoy y ayer sí, anteayer no: la racha es 2, no sigue de largo hasta el día 5.
    expect(connectionStreak([diasAtras(0), diasAtras(1), diasAtras(4), diasAtras(5)])).toBe(2);
  });

  it('no conectado ni hoy ni ayer: 0', () => {
    expect(connectionStreak([diasAtras(2), diasAtras(3)])).toBe(0);
  });
});
