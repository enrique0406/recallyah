// `expo-server-sdk` es ESM y jest no lo transforma; acá no se usa (el push va por
// un doble), así que se stubea a nivel de módulo para poder importar el servicio.
jest.mock('expo-server-sdk', () => ({
  Expo: class {
    static isExpoPushToken(): boolean {
      return true;
    }
    chunkPushNotifications<T>(m: T[]): T[][] {
      return [m];
    }
    async sendPushNotificationsAsync(): Promise<unknown[]> {
      return [];
    }
  },
}));

import { NotificationsService } from './notifications.service';
import type { BuiltContext, ContextBuilderService } from './context-builder.service';
import { GeckoDeciderService } from '../domain/gecko-decider.service';
import { NotificationRevalidatorService } from '../domain/notification-revalidator.service';
import type { PushDeliveryService } from '../infrastructure/push/push-delivery.service';
import type { ExpoPushService } from '../infrastructure/push/expo-push.service';
import { resolvePushCopy } from '../domain/push-copy';
import { SUPPORTED_LOCALES } from '../domain/notification.types';
import type {
  NotificationRepository,
  NotifStateEntity,
  PendingEvent,
} from '../domain/notification.repository.port';
import type {
  CharacterId,
  DueHabitInfo,
  GeckoNotification,
  UserHabitContext,
} from '../domain/notification.types';

// ============================================================================
// Prueba de integración del feed: motor real (decider + revalidador) contra un
// repo en memoria. Cubre los casos que pidió el reporte:
//   · 1 hábito activo → ninguna cifra puede decir 5/3/7...
//   · borrar / completar un hábito con notif pendiente → recalcula o descarta
//   · habit_counter / day_end / weekly / morning / streak_saver
//   · swipe (dismiss) y tap (open) → el evento no vuelve
//   · dos polls simultáneos → un solo evento
//   · las 5 traducciones → sin placeholders rotos
// ============================================================================

interface StoredEvent {
  id: string;
  userId: string;
  category: string;
  variant: string;
  characterId: string | null;
  i18nKey: string;
  params: Record<string, string | number>;
  subjectItemId: string | null;
  slotKey: string | null;
  openedAt: Date | null;
  supersededAt: Date | null;
  pushedAt: Date | null;
}

class FakeRepo implements NotificationRepository {
  events: StoredEvent[] = [];
  state: NotifStateEntity = { variantCursor: {}, pushesSentToday: 0, lastSlotDay: null };
  private seq = 0;

  allUserMeta = jest.fn(async () => []);
  getUserMeta = jest.fn(async () => ({
    locale: 'es',
    timezone: 'America/Costa_Rica',
    characterId: 'default' as CharacterId,
  }));

  getState = jest.fn(async () => ({ ...this.state, variantCursor: { ...this.state.variantCursor } }));
  saveState = jest.fn(async (_u: string, s: NotifStateEntity) => {
    this.state = { ...s, variantCursor: { ...s.variantCursor } };
  });

  recordEvent = jest.fn(
    async (
      userId: string,
      notif: GeckoNotification,
      characterId: CharacterId,
      slotKey: string | null = null,
    ): Promise<string | null> => {
      // Modela el @@unique([userId, slotKey]): sin await entre el chequeo y el
      // push, así dos llamadas encoladas por Promise.all se serializan como en la
      // base (la segunda choca).
      if (slotKey && this.events.some((e) => e.userId === userId && e.slotKey === slotKey)) {
        return null;
      }
      const id = `ev-${++this.seq}`;
      this.events.push({
        id,
        userId,
        category: notif.category,
        variant: notif.i18nKey.split('.').pop() ?? '',
        characterId: characterId === 'default' ? null : characterId,
        i18nKey: notif.i18nKey,
        params: notif.params,
        subjectItemId: notif.subjectItemId ?? null,
        slotKey,
        openedAt: null,
        supersededAt: null,
        pushedAt: null,
      });
      return id;
    },
  );

  listPendingToday = jest.fn(async (userId: string): Promise<PendingEvent[]> =>
    this.events
      .filter(
        (e) =>
          e.userId === userId &&
          e.openedAt === null &&
          e.supersededAt === null &&
          e.pushedAt === null,
      )
      .map((e) => ({
        id: e.id,
        category: e.category as PendingEvent['category'],
        variant: e.variant,
        characterId: (e.characterId ?? 'default') as CharacterId,
        i18nKey: e.i18nKey,
        params: e.params,
        subjectItemId: e.subjectItemId,
      })),
  );

  markOpened = jest.fn(async (_u: string, id: string) => {
    const e = this.events.find((x) => x.id === id);
    if (e && !e.openedAt) e.openedAt = new Date();
  });
  supersedeEvent = jest.fn(async (_u: string, id: string) => {
    const e = this.events.find((x) => x.id === id);
    if (e && !e.supersededAt) e.supersededAt = new Date();
  });
  markPushed = jest.fn(async (_u: string, id: string) => {
    const e = this.events.find((x) => x.id === id);
    if (e && !e.pushedAt) e.pushedAt = new Date();
  });

  getUnlockedSkins = jest.fn(async () => [] as string[]);
  unlockSkin = jest.fn(async () => {});
  saveSubscription = jest.fn(async () => {});
  deleteSubscription = jest.fn(async () => {});
  getSubscriptions = jest.fn(async () => []);
  savePushToken = jest.fn(async () => {});
  deletePushToken = jest.fn(async () => {});
  getPushTokens = jest.fn(async () => [] as string[]);

  /** Atajo para sembrar un evento "viejo" con params congelados. */
  seed(ev: Partial<StoredEvent> & Pick<StoredEvent, 'category' | 'i18nKey'>): StoredEvent {
    const row: StoredEvent = {
      id: `ev-${++this.seq}`,
      userId: 'u1',
      variant: ev.i18nKey.split('.').pop() ?? '',
      characterId: null,
      params: {},
      subjectItemId: null,
      slotKey: null,
      openedAt: null,
      supersededAt: null,
      pushedAt: null,
      ...ev,
    };
    this.events.push(row);
    return row;
  }
}

function baseCtx(over: Partial<UserHabitContext> = {}): UserHabitContext {
  return {
    userId: 'u1',
    locale: 'es',
    timezone: 'America/Costa_Rica',
    streak: 6,
    doneToday: 0,
    totalToday: 1,
    completedBeforeNoon: false,
    pointsToNextPhase: 800,
    phaseThreshold: 900,
    nextPhaseLabel: '2',
    daysAbsent: 0,
    milestoneReachedYesterday: null,
    characterId: 'default',
    localHour: 20,
    pointsToNextGecko: 400,
    nextGeckoName: 'Mago',
    geckoUnlocked: null,
    pushesSentToday: 0,
    topPendingHabit: 'leer',
    topPendingHabitId: 'h-leer',
    pendingToday: 1,
    counterHabit: null,
    weeklyDone: 4,
    weeklyTotal: 7,
    variantCursor: {},
    ...over,
  };
}

function dueMap(entries: Record<string, Partial<DueHabitInfo>> = {}): Map<string, DueHabitInfo> {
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

function makeService(built: BuiltContext) {
  const repo = new FakeRepo();
  const builder = {
    build: jest.fn(async () => built),
  } as unknown as ContextBuilderService;
  const push = { sendToUser: jest.fn(async () => false) } as unknown as PushDeliveryService;
  const expoPush = { sendToUser: jest.fn(async () => false) } as unknown as ExpoPushService;
  const svc = new NotificationsService(
    new GeckoDeciderService(),
    builder,
    new NotificationRevalidatorService(),
    push,
    expoPush,
    repo,
  );
  return { svc, repo, builder, push, expoPush };
}

describe('NotificationsService.getPending — cifras siempre vivas', () => {
  // El motor genera avisos distintos según la hora del día (mañana, tarde…): sin fijar el reloj, estas
  // pruebas pasaban por la tarde y fallaban por la mañana. Solo se simula la FECHA; los timers siguen reales.
  beforeAll(() => {
    jest.useFakeTimers({
      now: new Date(2026, 10, 16, 15, 0, 0),
      doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'queueMicrotask'],
    });
  });
  afterAll(() => {
    jest.useRealTimers();
  });

  it('1 hábito activo: un day_end viejo que decía "5 pendientes" se recalcula a 1', async () => {
    const built: BuiltContext = {
      ctx: baseCtx({ totalToday: 1, pendingToday: 1, doneToday: 0 }),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap({ 'h-leer': { text: 'leer' } }),
    };
    const { svc, repo } = makeService(built);
    repo.seed({
      category: 'day_end',
      i18nKey: 'notifications.day_end.v2',
      params: { pending: 5, done: 3, total: 8 }, // foto vieja: tenía 8 hábitos
    });

    const out = await svc.getPending('u1');

    expect(out).toHaveLength(1);
    expect(out[0].params).toEqual({ pending: 1, done: 0, total: 1 });
    expect(Number(out[0].params.pending)).toBeLessThanOrEqual(1);
  });

  it('1 hábito activo: un morning viejo con {total:7} se recalcula a 1', async () => {
    const built: BuiltContext = {
      ctx: baseCtx({ totalToday: 1 }),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap({ 'h-leer': { text: 'leer' } }),
    };
    const { svc, repo } = makeService(built);
    repo.seed({
      category: 'morning',
      i18nKey: 'notifications.morning.v1',
      params: { total: 7, streak: 12, habit: 'correr' },
    });

    const out = await svc.getPending('u1');
    expect(Number(out[0].params.total)).toBe(1);
  });

  it('borrar el hábito de un habit_counter pendiente → el evento se descarta (supersede) y no vuelve', async () => {
    const built: BuiltContext = {
      ctx: baseCtx(),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap({}), // h-agua ya no está: se borró
    };
    const { svc, repo } = makeService(built);
    const seeded = repo.seed({
      category: 'habit_counter',
      i18nKey: 'notifications.habit_counter.v1',
      subjectItemId: 'h-agua',
      params: { habit: 'tomar agua', done: 2, target: 9, remaining: 7 },
    });

    const out = await svc.getPending('u1');

    expect(out).toEqual([]);
    expect(repo.events.find((e) => e.id === seeded.id)?.supersededAt).toBeInstanceOf(Date);

    // Y un segundo poll tampoco lo trae.
    expect(await svc.getPending('u1')).toEqual([]);
  });

  it('completar el hábito de un habit_counter → se descarta', async () => {
    const built: BuiltContext = {
      ctx: baseCtx(),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap({
        'h-agua': { text: 'tomar agua', isCounter: true, target: 9, done: 9, doneFully: true },
      }),
    };
    const { svc, repo } = makeService(built);
    repo.seed({
      category: 'habit_counter',
      i18nKey: 'notifications.habit_counter.v1',
      subjectItemId: 'h-agua',
      params: { habit: 'tomar agua', done: 4, target: 9, remaining: 5 },
    });

    expect(await svc.getPending('u1')).toEqual([]);
  });

  it('habit_counter vivo: recalcula done/remaining al valor real de ahora', async () => {
    const built: BuiltContext = {
      ctx: baseCtx(),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap({
        'h-agua': { text: 'tomar agua', isCounter: true, target: 9, done: 6 },
      }),
    };
    const { svc, repo } = makeService(built);
    repo.seed({
      category: 'habit_counter',
      i18nKey: 'notifications.habit_counter.v2',
      subjectItemId: 'h-agua',
      params: { habit: 'tomar agua', done: 1, target: 9, remaining: 8 }, // viejo
    });

    const [ev] = await svc.getPending('u1');
    expect(ev.params).toEqual({ habit: 'tomar agua', done: 6, target: 9, remaining: 3 });
  });

  it('day_end: si ya no queda nada pendiente hoy, se descarta', async () => {
    const built: BuiltContext = {
      ctx: baseCtx({ pendingToday: 0, doneToday: 1, totalToday: 1 }),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap({ 'h-leer': { doneFully: true } }),
    };
    const { svc, repo } = makeService(built);
    repo.seed({
      category: 'day_end',
      i18nKey: 'notifications.day_end.v1',
      params: { pending: 2, done: 1, total: 3 },
    });
    expect(await svc.getPending('u1')).toEqual([]);
  });

  it('weekly: recalcula {done}/{total} y el bucket contra la semana real', async () => {
    const built: BuiltContext = {
      ctx: baseCtx({ weeklyDone: 6, weeklyTotal: 7 }),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap(),
    };
    const { svc, repo } = makeService(built);
    repo.seed({
      category: 'weekly',
      variant: 'low',
      i18nKey: 'notifications.weekly.low',
      params: { done: 2, total: 21 }, // foto vieja
    });

    const [ev] = await svc.getPending('u1');
    expect(ev.params).toEqual({ done: 6, total: 7 });
    expect(ev.i18nKey).toBe('notifications.weekly.high'); // 6/7 → high
  });

  it('weekly: sin hábitos en la semana → se descarta', async () => {
    const built: BuiltContext = {
      ctx: baseCtx({ weeklyTotal: 0, weeklyDone: 0 }),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap(),
    };
    const { svc, repo } = makeService(built);
    repo.seed({ category: 'weekly', i18nKey: 'notifications.weekly.mid', params: { done: 3, total: 12 } });
    expect(await svc.getPending('u1')).toEqual([]);
  });

  it('streak_saver: si el hábito ya se completó, se descarta', async () => {
    const built: BuiltContext = {
      ctx: baseCtx(),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap({ 'h-leer': { text: 'leer', doneFully: true } }),
    };
    const { svc, repo } = makeService(built);
    repo.seed({
      category: 'streak_saver',
      i18nKey: 'notifications.streak_saver.v1',
      subjectItemId: 'h-leer',
      params: { streak: 6, habit: 'leer', done: 0, total: 3 },
    });
    expect(await svc.getPending('u1')).toEqual([]);
  });

  it('streak_saver: refresca el nombre del hábito al valor actual', async () => {
    const built: BuiltContext = {
      ctx: baseCtx({ streak: 6, doneToday: 1, totalToday: 2 }),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap({ 'h-leer': { text: 'leer 30 páginas' } }),
    };
    const { svc, repo } = makeService(built);
    repo.seed({
      category: 'streak_saver',
      i18nKey: 'notifications.streak_saver.v3',
      subjectItemId: 'h-leer',
      params: { streak: 6, habit: 'leer', done: 0, total: 2 },
    });
    const [ev] = await svc.getPending('u1');
    expect(ev.params.habit).toBe('leer 30 páginas');
  });

  it('milestone (no lleva cifras vivas) pasa sin tocar', async () => {
    const built: BuiltContext = {
      ctx: baseCtx(),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap(),
    };
    const { svc, repo, builder } = makeService(built);
    repo.seed({ category: 'milestone', i18nKey: 'notifications.milestone.d7', params: {} });

    const out = await svc.getPending('u1');
    expect(out).toHaveLength(1);
    expect(out[0].i18nKey).toBe('notifications.milestone.d7');
    // No arma contexto para un feed que solo tiene categorías "de momento".
    expect(builder.build).not.toHaveBeenCalled();
  });
});

describe('NotificationsService — swipe / tap / duplicados', () => {
  // Contexto "vacío": si tras el swipe/tap el feed cae al compute-now (según la
  // hora real del test), el decider no produce nada y el aserto queda estable.
  const built: BuiltContext = {
    ctx: baseCtx({
      totalToday: 0,
      pendingToday: 0,
      doneToday: 0,
      streak: 0,
      weeklyTotal: 0,
      weeklyDone: 0,
      daysAbsent: 0,
      pointsToNextPhase: 9999,
      pointsToNextGecko: 9999,
      topPendingHabit: null,
      topPendingHabitId: null,
    }),
    newlyUnlockedSkins: [],
    dueHabitsById: dueMap({ 'h-leer': { text: 'leer' } }),
  };

  it('swipe (markDismissed): el evento no vuelve a aparecer', async () => {
    const { svc, repo } = makeService(built);
    const ev = repo.seed({ category: 'milestone', i18nKey: 'notifications.milestone.d7', params: {} });

    expect(await svc.getPending('u1')).toHaveLength(1);
    await svc.markDismissed('u1', ev.id);
    expect(await svc.getPending('u1')).toEqual([]);
  });

  it('tap (markOpened): el evento sale de pendientes (push ya visto → no se re-toastea)', async () => {
    const { svc, repo } = makeService(built);
    const ev = repo.seed({ category: 'milestone', i18nKey: 'notifications.milestone.d7', params: {} });

    await svc.markOpened('u1', ev.id);
    expect(await svc.getPending('u1')).toEqual([]);
  });

  it('dos runs simultáneos del mismo slot → un solo evento (dedupe por slotKey)', async () => {
    const eveningCtx: BuiltContext = {
      ctx: baseCtx({
        localHour: 20,
        streak: 6,
        doneToday: 0,
        totalToday: 2,
        pendingToday: 2,
        topPendingHabit: 'leer',
        topPendingHabitId: 'h-leer',
      }),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap({ 'h-leer': { text: 'leer' } }),
    };
    const { svc, repo } = makeService(eveningCtx);

    const [a, b] = await Promise.all([
      svc.runSlotForUser('u1', 'evening', true),
      svc.runSlotForUser('u1', 'evening', true),
    ]);

    const created = [a, b].filter(Boolean);
    expect(created).toHaveLength(1);
    expect(repo.events).toHaveLength(1);
    expect(repo.state.pushesSentToday).toBe(1); // el cap contó UNA sola vez
  });

  it('entregado como push → el feed NO lo muestra como toast (nada de push + toast)', async () => {
    const eveningCtx: BuiltContext = {
      ctx: baseCtx({
        localHour: 20,
        streak: 6,
        doneToday: 0,
        totalToday: 2,
        pendingToday: 2,
        topPendingHabit: 'leer',
        topPendingHabitId: 'h-leer',
      }),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap({ 'h-leer': { text: 'leer' } }),
    };
    const { svc, repo, expoPush } = makeService(eveningCtx);
    (expoPush.sendToUser as jest.Mock).mockResolvedValue(true); // hay un dispositivo

    const eventId = await svc.runSlotForUser('u1', 'evening', true); // cron entrega push
    expect(eventId).toBeTruthy();
    expect(repo.markPushed).toHaveBeenCalledWith('u1', eventId);

    // El feed in-app no lo trae: el usuario ya lo recibió en la bandeja.
    expect(await repo.listPendingToday('u1')).toEqual([]);
  });

  it('push sin destino (sin token) → el evento SÍ queda para el toast de respaldo', async () => {
    const eveningCtx: BuiltContext = {
      ctx: baseCtx({
        localHour: 20,
        streak: 6,
        doneToday: 0,
        totalToday: 2,
        pendingToday: 2,
        topPendingHabit: 'leer',
        topPendingHabitId: 'h-leer',
      }),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap({ 'h-leer': { text: 'leer' } }),
    };
    const { svc, repo } = makeService(eveningCtx); // push/expoPush devuelven false

    await svc.runSlotForUser('u1', 'evening', true);
    expect(repo.markPushed).not.toHaveBeenCalled();
    expect(repo.events[0].pushedAt).toBeNull();
  });

  it('el mismo slot no vuelve a emitir en la siguiente hora del cron', async () => {
    const eveningCtx: BuiltContext = {
      ctx: baseCtx({
        localHour: 20,
        streak: 6,
        doneToday: 0,
        totalToday: 2,
        pendingToday: 2,
        topPendingHabitId: 'h-leer',
        topPendingHabit: 'leer',
      }),
      newlyUnlockedSkins: [],
      dueHabitsById: dueMap({ 'h-leer': { text: 'leer' } }),
    };
    const { svc, repo } = makeService(eveningCtx);

    const first = await svc.runSlotForUser('u1', 'evening', true); // 19:00
    const second = await svc.runSlotForUser('u1', 'evening', true); // 20:00, mismo slot/día

    expect(first).toBeTruthy();
    expect(second).toBeNull();
    expect(repo.events).toHaveLength(1);
  });
});

describe('copy revalidado → sin placeholders rotos en los 5 idiomas', () => {
  const built: BuiltContext = {
    ctx: baseCtx({ totalToday: 1, pendingToday: 1, weeklyDone: 6, weeklyTotal: 7 }),
    newlyUnlockedSkins: [],
    dueHabitsById: dueMap({
      'h-agua': { text: 'tomar agua', isCounter: true, target: 9, done: 6 },
      'h-leer': { text: 'leer' },
    }),
  };

  const seeds: { category: string; i18nKey: string; subjectItemId?: string; params: Record<string, string | number> }[] = [
    { category: 'habit_counter', i18nKey: 'notifications.habit_counter.v1', subjectItemId: 'h-agua', params: { habit: 'x', done: 0, target: 9, remaining: 9 } },
    { category: 'day_end', i18nKey: 'notifications.day_end.v1', params: { pending: 9, done: 0, total: 9 } },
    { category: 'weekly', i18nKey: 'notifications.weekly.low', params: { done: 0, total: 99 } },
    { category: 'morning', i18nKey: 'notifications.morning.v4', subjectItemId: 'h-leer', params: { total: 9, streak: 9, habit: 'x' } },
  ];

  it.each(SUPPORTED_LOCALES)('%s', async (locale) => {
    const { svc, repo } = makeService(built);
    for (const s of seeds) repo.seed(s as never);

    const out = await svc.getPending('u1');
    expect(out.length).toBeGreaterThan(0);

    for (const ev of out) {
      const copy = resolvePushCopy(ev.category, ev.i18nKey, ev.params, 'default', locale);
      const text = `${copy.title} ${copy.body}`;
      expect(text).not.toMatch(/\{[^}]*\}/); // ningún {placeholder} sin resolver
      expect(text).not.toMatch(/\s{2,}/); // ningún hueco doble (placeholder vacío)
      // day_end / morning: nunca una cifra
      if (ev.category === 'day_end' || ev.category === 'morning') {
        expect(text).not.toMatch(/\d/);
      }
    }
  });
});
