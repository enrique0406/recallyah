import { describe, expect, it } from 'vitest';
import { resolveCopy } from './resolve';

// El copy interpola números pegados a sustantivos y verbos ("{total} hábitos").
// Con total=1 eso daba "1 hábitos". La sintaxis {clave:singular|plural} lo
// resuelve; estos casos la fijan.
describe('resolveCopy — pluralización', () => {
  it('usa el singular cuando el valor es 1', () => {
    const r = resolveCopy('morning', 'notifications.morning.v1', { total: 1 }, 'default');
    expect(r.body).toContain('1 hábito.');
    expect(r.body).not.toContain('1 hábitos');
  });

  it('usa el plural cuando el valor no es 1', () => {
    const r = resolveCopy('morning', 'notifications.morning.v1', { total: 3 }, 'default');
    expect(r.body).toContain('3 hábitos');
  });

  it('pluraliza también los verbos', () => {
    const one = resolveCopy('morning', 'notifications.morning.v5', { total: 1 }, 'default');
    const many = resolveCopy('morning', 'notifications.morning.v5', { total: 5 }, 'default');
    expect(one.body).toContain('1 hábito nos separa');
    expect(many.body).toContain('5 hábitos nos separan');
  });

  it('aplica el selector en el título, no solo en el cuerpo', () => {
    const one = resolveCopy('skin_teaser', 'notifications.skin_teaser.v2', { points: 1, gecko: 'Mago' }, 'default');
    const many = resolveCopy('skin_teaser', 'notifications.skin_teaser.v2', { points: 3, gecko: 'Mago' }, 'default');
    expect(one.title).toBe('1 punto para Mago');
    expect(many.title).toBe('3 puntos para Mago');
  });

  it('pluraliza los avisos nuevos (habit_counter y day_end)', () => {
    const one = resolveCopy('habit_counter', 'notifications.habit_counter.v2', { habit: 'tomar agua', done: 8, target: 9, remaining: 1 }, 'default');
    const many = resolveCopy('day_end', 'notifications.day_end.v1', { pending: 3, hours: 2, done: 1, total: 4 }, 'default');
    expect(one.body).toContain('1 vez más');
    expect(many.body).toContain('2 horas y faltan 3 hábitos');
  });

  it('sigue interpolando las claves simples y borra las que faltan', () => {
    const r = resolveCopy('streak_saver', 'notifications.streak_saver.v1', { streak: 1 }, 'default');
    expect(r.title).toBe('Nuestra racha de 1 día 👀');
    expect(r.body).toBe('Nos falta . Cinco minutos y la salvamos.'); // {habit} ausente → vacío
  });
});
