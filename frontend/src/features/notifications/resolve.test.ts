import { describe, expect, it } from 'vitest';
import { resolveCopy } from './resolve';

// El copy interpola números pegados a sustantivos y verbos ("{remaining} veces").
// Con valor=1 eso daba "1 veces". La sintaxis {clave:singular|plural} lo resuelve;
// estos casos la fijan.
//
// Los conteos de hábitos/racha/horas del día a día ({total}/{pending}/{done}/
// {streak}/{hours}) se sacaron del copy a propósito — ver el comentario en
// catalog.ts. Solo quedan cifras en habit_counter ({remaining}/{done}/{target}),
// weekly ({done}/{total}) y los avisos de puntos ({points}), y el feed las
// revalida contra el estado vivo antes de mostrar.
describe('resolveCopy — pluralización', () => {
  it('usa el singular cuando el valor es 1', () => {
    const r = resolveCopy(
      'habit_counter',
      'notifications.habit_counter.v3',
      { habit: 'tomar agua', remaining: 1 },
      'default',
    );
    expect(r.body).toContain('Queda 1 vez de tomar agua');
    expect(r.body).not.toContain('1 veces');
  });

  it('usa el plural cuando el valor no es 1', () => {
    const r = resolveCopy(
      'habit_counter',
      'notifications.habit_counter.v3',
      { habit: 'tomar agua', remaining: 4 },
      'default',
    );
    expect(r.body).toContain('Quedan 4 veces de tomar agua');
  });

  it('pluraliza también los verbos', () => {
    const one = resolveCopy('evolution', 'notifications.evolution.v1', { points: 1 }, 'default');
    const many = resolveCopy('evolution', 'notifications.evolution.v1', { points: 5 }, 'default');
    expect(one.body).toContain('Me falta 1 pt');
    expect(many.body).toContain('Me faltan 5 pts');
  });

  it('aplica el selector en el título, no solo en el cuerpo', () => {
    const one = resolveCopy('skin_teaser', 'notifications.skin_teaser.v2', { points: 1, gecko: 'Mago' }, 'default');
    const many = resolveCopy('skin_teaser', 'notifications.skin_teaser.v2', { points: 3, gecko: 'Mago' }, 'default');
    expect(one.title).toBe('1 punto para Mago');
    expect(many.title).toBe('3 puntos para Mago');
  });

  it('pluraliza el aviso de contador (habit_counter)', () => {
    const one = resolveCopy(
      'habit_counter',
      'notifications.habit_counter.v2',
      { habit: 'tomar agua', done: 8, target: 9, remaining: 1 },
      'default',
    );
    const many = resolveCopy(
      'habit_counter',
      'notifications.habit_counter.v2',
      { habit: 'tomar agua', done: 5, target: 9, remaining: 4 },
      'default',
    );
    expect(one.body).toContain('1 vez más');
    expect(many.body).toContain('4 veces más');
  });

  it('day_end ya no lleva ninguna cifra: el texto es el mismo con o sin params', () => {
    const conParams = resolveCopy(
      'day_end',
      'notifications.day_end.v1',
      { pending: 3, done: 1, total: 4 },
      'default',
    );
    const sinParams = resolveCopy('day_end', 'notifications.day_end.v1', {}, 'default');
    expect(conParams.body).toBe(sinParams.body);
    expect(conParams.body).not.toMatch(/\d/);
  });

  it('sigue interpolando las claves simples y borra las que faltan', () => {
    const r = resolveCopy('streak_saver', 'notifications.streak_saver.v1', {}, 'default');
    expect(r.title).toBe('Nuestra racha está en juego 👀');
    expect(r.body).toBe('Nos falta . Cinco minutos y la salvamos.'); // {habit} ausente → vacío
  });
});
