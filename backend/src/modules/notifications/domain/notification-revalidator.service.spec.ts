import { NotificationRevalidatorService } from './notification-revalidator.service';
import type { PendingEvent } from './notification.repository.port';
import type { DueHabitInfo, UserHabitContext } from './notification.types';

// El revalidador recibe un evento pendiente (con params CONGELADOS en la emisión)
// y el contexto RECIÉN construido, y decide: recomputar cifras contra el estado
// vivo, o descartar (null) si la premisa del aviso ya no aplica.

const svc = new NotificationRevalidatorService();

// Contexto base "sano": 3 hábitos hoy, 1 hecho, racha 5, sin puntos cerca.
function ctx(over: Partial<UserHabitContext> = {}): UserHabitContext {
  return {
    userId: 'u1',
    locale: 'es',
    timezone: 'America/Costa_Rica',
    streak: 5,
    doneToday: 1,
    totalToday: 3,
    completedBeforeNoon: false,
    pointsToNextPhase: 500,
    phaseThreshold: 900,
    nextPhaseLabel: '2',
    daysAbsent: 0,
    milestoneReachedYesterday: null,
    characterId: 'default',
    localHour: 20,
    pointsToNextGecko: 300,
    nextGeckoName: 'Mago',
    geckoUnlocked: null,
    pushesSentToday: 1,
    topPendingHabit: 'leer',
    topPendingHabitId: 'h-leer',
    pendingToday: 2,
    counterHabit: { itemId: 'h-agua', habit: 'tomar agua', done: 5, target: 9 },
    weeklyDone: 12,
    weeklyTotal: 21,
    variantCursor: {},
    ...over,
  };
}

function due(entries: Record<string, Partial<DueHabitInfo>>): Map<string, DueHabitInfo> {
  const m = new Map<string, DueHabitInfo>();
  for (const [id, v] of Object.entries(entries)) {
    m.set(id, {
      text: v.text ?? id,
      isCounter: v.isCounter ?? false,
      target: v.target ?? 1,
      done: v.done ?? 0,
      doneFully: v.doneFully ?? false,
    });
  }
  return m;
}

function ev(over: Partial<PendingEvent>): PendingEvent {
  return {
    id: 'e1',
    category: 'day_end',
    variant: 'v1',
    characterId: 'default',
    i18nKey: 'notifications.day_end.v1',
    params: {},
    subjectItemId: null,
    ...over,
  };
}

describe('NotificationRevalidatorService', () => {
  describe('habit_counter', () => {
    const base = ev({
      category: 'habit_counter',
      i18nKey: 'notifications.habit_counter.v1',
      subjectItemId: 'h-agua',
      params: { habit: 'tomar agua', done: 1, target: 9, remaining: 8 }, // foto vieja
    });

    it('recomputa done/remaining contra el estado vivo', () => {
      const r = svc.revalidate(
        base,
        ctx(),
        due({ 'h-agua': { text: 'tomar agua', isCounter: true, target: 9, done: 6 } }),
      );
      expect(r).toEqual({
        i18nKey: 'notifications.habit_counter.v1',
        params: { habit: 'tomar agua', done: 6, target: 9, remaining: 3 },
      });
    });

    it('descarta si el hábito ya no está entre los de hoy (borrado / archivado)', () => {
      expect(svc.revalidate(base, ctx(), due({}))).toBeNull();
    });

    it('descarta si el contador ya se completó', () => {
      const r = svc.revalidate(
        base,
        ctx(),
        due({ 'h-agua': { isCounter: true, target: 9, done: 9, doneFully: true } }),
      );
      expect(r).toBeNull();
    });

    it('descarta si el hábito dejó de ser de contador (target bajó a 1)', () => {
      const r = svc.revalidate(
        base,
        ctx(),
        due({ 'h-agua': { isCounter: false, target: 1, done: 0 } }),
      );
      expect(r).toBeNull();
    });
  });

  describe('day_end', () => {
    const base = ev({ category: 'day_end', i18nKey: 'notifications.day_end.v2' });

    it('recomputa pending/done/total', () => {
      const r = svc.revalidate(base, ctx({ pendingToday: 1, doneToday: 4, totalToday: 5 }), due({}));
      expect(r).toEqual({
        i18nKey: 'notifications.day_end.v2',
        params: { pending: 1, done: 4, total: 5 },
      });
    });

    it('descarta si ya no queda nada pendiente hoy', () => {
      expect(svc.revalidate(base, ctx({ pendingToday: 0 }), due({}))).toBeNull();
    });
  });

  describe('weekly', () => {
    const base = ev({ category: 'weekly', i18nKey: 'notifications.weekly.low', variant: 'low' });

    it('recomputa el bucket segun el ratio de AHORA', () => {
      const r = svc.revalidate(base, ctx({ weeklyDone: 20, weeklyTotal: 21 }), due({}));
      expect(r).toEqual({
        i18nKey: 'notifications.weekly.high',
        params: { done: 20, total: 21 },
      });
    });

    it('descarta si ya no hay hábitos en la semana', () => {
      expect(svc.revalidate(base, ctx({ weeklyTotal: 0 }), due({}))).toBeNull();
    });
  });

  describe('streak_saver', () => {
    const base = ev({
      category: 'streak_saver',
      i18nKey: 'notifications.streak_saver.v1',
      subjectItemId: 'h-leer',
    });

    it('descarta si el hábito a salvar ya se hizo', () => {
      const r = svc.revalidate(
        base,
        ctx(),
        due({ 'h-leer': { text: 'leer', doneFully: true } }),
      );
      expect(r).toBeNull();
    });

    it('descarta si la racha ya no está en juego', () => {
      const r = svc.revalidate(
        base,
        ctx({ streak: 1 }),
        due({ 'h-leer': { text: 'leer' } }),
      );
      expect(r).toBeNull();
    });

    it('recomputa con el nombre vivo del hábito', () => {
      const r = svc.revalidate(
        base,
        ctx(),
        due({ 'h-leer': { text: 'leer 20 páginas' } }),
      );
      expect(r?.params.habit).toBe('leer 20 páginas');
    });
  });

  describe('morning', () => {
    it('descarta si hoy no toca ningún hábito', () => {
      const base = ev({ category: 'morning', i18nKey: 'notifications.morning.v4' });
      expect(svc.revalidate(base, ctx({ totalToday: 0 }), due({}))).toBeNull();
    });

    it('la v4 (nombra el hábito) cae a v1 si no hay hábito válido', () => {
      const base = ev({
        category: 'morning',
        i18nKey: 'notifications.morning.v4',
        subjectItemId: 'h-x',
      });
      const r = svc.revalidate(base, ctx({ topPendingHabit: null }), due({}));
      expect(r?.i18nKey).toBe('notifications.morning.v1');
    });
  });

  describe('evolution / skin_teaser', () => {
    it('evolution se descarta si ya evolucionó', () => {
      const base = ev({ category: 'evolution', i18nKey: 'notifications.evolution.v1' });
      expect(svc.revalidate(base, ctx({ pointsToNextPhase: 0 }), due({}))).toBeNull();
    });

    it('skin_teaser se descarta si ya se desbloqueó el gecko', () => {
      const base = ev({ category: 'skin_teaser', i18nKey: 'notifications.skin_teaser.v1' });
      expect(svc.revalidate(base, ctx({ pointsToNextGecko: 0 }), due({}))).toBeNull();
    });
  });

  describe('categorías de momento (no envejecen)', () => {
    it('milestone pasa tal cual', () => {
      const base = ev({
        category: 'milestone',
        i18nKey: 'notifications.milestone.d7',
        params: { foo: 1 },
      });
      expect(svc.revalidate(base, ctx(), due({}))).toEqual({
        i18nKey: 'notifications.milestone.d7',
        params: { foo: 1 },
      });
    });
  });
});
