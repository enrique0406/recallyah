import { resolvePushCopy } from './push-copy';

// El push del gecko tiene que respetar User.locale. Antes `resolvePushCopy` no
// tomaba locale para nada y todo salía en español sin importar el idioma de la
// app — ver notifications.service.ts / push-delivery.service.ts / expo-push.service.ts.
describe('resolvePushCopy — idioma', () => {
  it('devuelve el copy en español por default (compatibilidad hacia atrás)', () => {
    const copy = resolvePushCopy('milestone', 'notifications.milestone.d7', {}, 'default');
    expect(copy.title).toBe('Una semana entera 🏅');
  });

  it.each([
    ['en', 'A full week 🏅'],
    ['fr', 'Une semaine complète 🏅'],
    ['de', 'Eine ganze Woche 🏅'],
    ['pt-BR', 'Uma semana inteira 🏅'],
  ])('resuelve %s con su propio catálogo', (locale, expectedTitle) => {
    const copy = resolvePushCopy('milestone', 'notifications.milestone.d7', {}, 'default', locale);
    expect(copy.title).toBe(expectedTitle);
  });

  it('un locale no soportado cae a español, no a un texto genérico', () => {
    const es = resolvePushCopy('milestone', 'notifications.milestone.d7', {}, 'default', 'es');
    const raro = resolvePushCopy('milestone', 'notifications.milestone.d7', {}, 'default', 'xx');
    expect(raro).toEqual(es);
  });

  it('una voz de skin sin esa categoría en el idioma nuevo cae a default de ESE idioma (no a español)', () => {
    // 'blue' en inglés no tiene entrada propia para 'evolution' (solo existe la
    // voz 'default' en los idiomas nuevos) — tiene que caer a default-en, no a
    // default-es ni a blue-es.
    const copy = resolvePushCopy('evolution', 'notifications.evolution.v1', { points: 5 }, 'blue', 'en');
    expect(copy.title).toBe('Feeling weird... 👀');
  });

  it('interpola placeholders y singular/plural en el idioma resuelto', () => {
    const copy = resolvePushCopy(
      'habit_counter',
      'notifications.habit_counter.v2',
      { habit: 'Water', remaining: 1 },
      'default',
      'en',
    );
    expect(copy.body).toBe('Water: 1 more time and we close it out.');
  });

  it('plural cuando el valor no es 1', () => {
    const copy = resolvePushCopy(
      'habit_counter',
      'notifications.habit_counter.v2',
      { habit: 'Water', remaining: 3 },
      'default',
      'en',
    );
    expect(copy.body).toBe('Water: 3 more times and we close it out.');
  });
});
