import { resolvePushCopy } from './push-copy';
import { SUPPORTED_LOCALES, type NotificationCategory } from './notification.types';

// Todas las (categoría, variante) que el decider puede emitir. Si agregás una
// variante nueva al decider, agregala acá.
const EMITTABLE: Record<NotificationCategory, string[]> = {
  morning: ['v1', 'v2', 'v3', 'v4', 'v5'],
  streak_saver: ['v1', 'v2', 'v3', 'v4', 'v5'],
  milestone: ['d3', 'd7', 'd14', 'd30', 'd60', 'd100', 'd365'],
  weekly: ['high', 'mid', 'low'],
  evolution: ['v1', 'v2', 'v3'],
  winback: ['d1', 'd3', 'd7', 'd14'],
  skin_teaser: ['v1', 'v2'],
  skin_unlock: ['v1'],
  habit_counter: ['v1', 'v2', 'v3'],
  day_end: ['v1', 'v2', 'v3'],
};

// Un set de params que cubre TODAS las claves que cualquier categoría interpola.
// `n` controla singular (1) vs plural (2+): las dos formas tienen que resolver
// sin dejar un `{...}` colgado.
const paramsFor = (n: number) => ({
  total: n,
  streak: n,
  habit: 'tomar agua',
  done: n,
  target: n + 3,
  remaining: n,
  pending: n,
  points: n,
  phase: 'fase 2',
  gecko: 'Mago',
});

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

// Cobertura: toda variante emitible resuelve a un texto real —sin `{...}` sin
// interpolar— en los 5 idiomas y en singular y plural. Reemplaza al viejo test de
// "single source" (el catálogo del push se mantiene a mano desde que es
// multi-idioma).
describe('resolvePushCopy — cobertura', () => {
  const cases = SUPPORTED_LOCALES.flatMap((locale) =>
    (Object.entries(EMITTABLE) as [NotificationCategory, string[]][]).flatMap(
      ([cat, variants]) => variants.map((v) => ({ locale, cat, v })),
    ),
  );

  it.each(cases)('$locale · $cat.$v resuelve sin placeholders', ({ locale, cat, v }) => {
    for (const n of [1, 2]) {
      const copy = resolvePushCopy(cat, `notifications.${cat}.${v}`, paramsFor(n), 'default', locale);
      expect(copy.title.length).toBeGreaterThan(0);
      expect(copy.body.length).toBeGreaterThan(0);
      expect(`${copy.title} ${copy.body}`).not.toMatch(/\{[^}]*\}/);
    }
  });

  // `morning`/`streak_saver`/`day_end` no deben llevar NINGÚN número: son el
  // subconjunto filtrado que no cuadra con lo que el usuario ve en Home.
  it.each(SUPPORTED_LOCALES)('%s · morning/streak_saver/day_end no llevan cifras', (locale) => {
    for (const cat of ['morning', 'streak_saver', 'day_end'] as const) {
      for (const v of EMITTABLE[cat]) {
        const copy = resolvePushCopy(cat, `notifications.${cat}.${v}`, paramsFor(7), 'default', locale);
        expect(`${copy.title} ${copy.body}`).not.toMatch(/\d/);
      }
    }
  });
});
