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
    const one = resolveCopy('skin_teaser', 'notifications.skin_teaser.v2', { days: 1, skin: 'astronauta' }, 'default');
    const many = resolveCopy('skin_teaser', 'notifications.skin_teaser.v2', { days: 3, skin: 'astronauta' }, 'default');
    expect(one.title).toBe('1 día para astronauta');
    expect(many.title).toBe('3 días para astronauta');
  });

  it('sigue interpolando las claves simples y borra las que faltan', () => {
    const r = resolveCopy('streak_saver', 'notifications.streak_saver.v1', { streak: 1 }, 'default');
    expect(r.title).toBe('Nuestra racha de 1 día 👀');
    expect(r.body).toBe('Nos falta . Cinco minutos y la salvamos.'); // {habit} ausente → vacío
  });
});
