import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { FREE_LIMITS, itemKind } from '../../../core/domain/plan-limits';
import { connectionStreak } from '../../../core/domain/connection-streak';
import { addDays, toDayKey } from '../../../core/domain/dates';
import { grantsPro, type SubscriptionStatus } from '../../billing/domain/subscription.types';
import {
  IAP_GCOIN_PACKS,
  iapGcoinPackByProduct,
} from '../../../core/domain/divisas-catalog';
import {
  DEFAULT_PRO_PRICE_USD,
  DEFAULT_STORE_COMMISSION_PCT,
  net,
  round2,
} from '../domain/pricing';

// ─────────────────────────────────────────────────────────────────────────────
// Métricas agregadas del backoffice. TODO endpoint admin previo era por-usuario;
// esto agrega a nivel producto: crecimiento, actividad, monetización y economía.
//
// ⚠️ Escala: varios cálculos (rachas, actividad) cargan todos los `app_days` y
// los agrupan en memoria. Con la base actual (cientos de filas) es instantáneo;
// con millones habrá que mover el agrupado a SQL. Está aislado en helpers para
// que ese cambio sea local.
// ─────────────────────────────────────────────────────────────────────────────
@Injectable()
export class AdminMetricsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private pricing() {
    const proPriceUsd = Number(
      this.config.get<string>('PRO_PRICE_USD') ?? DEFAULT_PRO_PRICE_USD,
    );
    const commissionPct = Number(
      this.config.get<string>('STORE_COMMISSION_PCT') ?? DEFAULT_STORE_COMMISSION_PCT,
    );
    return { proPriceUsd, commissionPct };
  }

  // Todos los app_days, agrupados por usuario (una sola query).
  private async appDaysByUser(): Promise<Map<string, string[]>> {
    const rows = await this.prisma.appDay.findMany({ select: { userId: true, day: true } });
    const map = new Map<string, string[]>();
    for (const r of rows) {
      const arr = map.get(r.userId) ?? [];
      arr.push(r.day);
      map.set(r.userId, arr);
    }
    return map;
  }

  // ── RESUMEN (Panel) ────────────────────────────────────────────────────────
  async summary() {
    const now = new Date();
    const key = (daysAgo: number) => toDayKey(addDays(now, -daysAgo));
    const since = (daysAgo: number) => addDays(now, -daysAgo);

    const [total, new3d, new7d, new30d, users, appDays, subs, habits, completions, notes] =
      await this.prisma.$transaction([
        this.prisma.user.count(),
        this.prisma.user.count({ where: { createdAt: { gte: since(3) } } }),
        this.prisma.user.count({ where: { createdAt: { gte: since(7) } } }),
        this.prisma.user.count({ where: { createdAt: { gte: since(30) } } }),
        this.prisma.user.findMany({ select: { id: true, isPro: true, proSource: true } }),
        this.prisma.appDay.findMany({ select: { userId: true, day: true } }),
        this.prisma.subscription.findMany({ select: { source: true, status: true, expiresAt: true } }),
        this.prisma.item.count({ where: { isHabit: true, deletedAt: null } }),
        this.prisma.completion.count(),
        this.prisma.note.count(),
      ]);

    // Actividad: usuarios distintos con al menos un app_day en la ventana.
    const activeSince = (fromKey: string) => {
      const set = new Set<string>();
      for (const d of appDays) if (d.day >= fromKey) set.add(d.userId);
      return set.size;
    };
    const todayK = toDayKey(now);

    // Rachas por usuario.
    const byUser = new Map<string, string[]>();
    for (const d of appDays) {
      const arr = byUser.get(d.userId) ?? [];
      arr.push(d.day);
      byUser.set(d.userId, arr);
    }
    const streaks = [...byUser.values()].map((days) => connectionStreak(days));
    const streakAtLeast = (n: number) => streaks.filter((s) => s >= n).length;

    const proTotal = users.filter((u) => u.isPro).length;
    const proPaid = users.filter((u) => u.isPro && u.proSource === 'purchase').length;

    return {
      users: { total, new3d, new7d, new30d },
      active: {
        today: activeSince(todayK),
        last7d: activeSince(key(7)),
        last30d: activeSince(key(30)),
      },
      pro: { total: proTotal, paid: proPaid, granted: proTotal - proPaid },
      streaks: {
        active3plus: streakAtLeast(3),
        active7plus: streakAtLeast(7),
        active30plus: streakAtLeast(30),
      },
      content: { habits, completions, notes },
      subscriptionsActive: subs.filter((s) =>
        grantsPro(s.status as SubscriptionStatus, s.expiresAt),
      ).length,
    };
  }

  // ── CRECIMIENTO (serie diaria) ─────────────────────────────────────────────
  async growth(days = 30) {
    const span = Math.min(Math.max(days, 1), 365);
    const now = new Date();
    const from = addDays(now, -(span - 1));

    const [users, appDays] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where: { createdAt: { gte: addDays(from, -1) } },
        select: { createdAt: true },
      }),
      this.prisma.appDay.findMany({
        where: { day: { gte: toDayKey(from) } },
        select: { userId: true, day: true },
      }),
    ]);

    const signupsByDay = new Map<string, number>();
    for (const u of users) {
      const k = toDayKey(u.createdAt);
      signupsByDay.set(k, (signupsByDay.get(k) ?? 0) + 1);
    }
    const activeByDay = new Map<string, Set<string>>();
    for (const d of appDays) {
      const set = activeByDay.get(d.day) ?? new Set<string>();
      set.add(d.userId);
      activeByDay.set(d.day, set);
    }

    const series: { date: string; signups: number; activeUsers: number }[] = [];
    for (let i = 0; i < span; i++) {
      const k = toDayKey(addDays(from, i));
      series.push({
        date: k,
        signups: signupsByDay.get(k) ?? 0,
        activeUsers: activeByDay.get(k)?.size ?? 0,
      });
    }
    return { days: span, series };
  }

  // ── MONETIZACIÓN ───────────────────────────────────────────────────────────
  async monetization() {
    const { proPriceUsd, commissionPct } = this.pricing();
    const now = Date.now();

    const [users, subs] = await this.prisma.$transaction([
      this.prisma.user.findMany({ select: { isPro: true, proSource: true } }),
      this.prisma.subscription.findMany({
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { email: true } } },
      }),
    ]);

    const total = users.length;
    const pro = users.filter((u) => u.isPro).length;
    const free = total - pro;
    const paidPro = users.filter((u) => u.isPro && u.proSource === 'purchase').length;

    const bySource = { apple: 0, google: 0, manual: 0 };
    // Regalados vigentes: del panel (transactionId `manual:`) o de un gimnasio (`gym:`).
    const regalados = { panel: 0, gym: 0 };
    const subscribers = subs.map((s) => {
      const vigente = grantsPro(s.status as SubscriptionStatus, s.expiresAt);
      if (vigente && s.source in bySource) bySource[s.source as keyof typeof bySource]++;
      if (vigente && s.source === 'manual') {
        if (s.transactionId.startsWith('gym:')) regalados.gym++;
        else regalados.panel++;
      }
      return {
        email: s.user?.email ?? null,
        source: s.source,
        productId: s.productId,
        status: s.status,
        autoRenewing: s.autoRenewing,
        since: s.createdAt,
        expiresAt: s.expiresAt,
        active: vigente,
      };
    });

    // Suscripciones PAGADAS y vigentes (apple/google, no las regaladas).
    const activePaid = subs.filter(
      (s) =>
        (s.source === 'apple' || s.source === 'google') &&
        grantsPro(s.status as SubscriptionStatus, s.expiresAt),
    );

    // MRR: recurrente mensual de las pagas vigentes.
    const mrrGross = round2(activePaid.length * proPriceUsd);

    // Estimación de lo cobrado hasta ahora: meses transcurridos por suscripción
    // paga (real), tope en expiresAt o ahora. Aproximado — no hay registro de
    // pagos real todavía.
    let lifetimeProGross = 0;
    for (const s of subs) {
      if (s.source !== 'apple' && s.source !== 'google') continue;
      const start = s.createdAt.getTime();
      const end = Math.min(s.expiresAt?.getTime() ?? now, now);
      const months = Math.max(1, Math.round((end - start) / (30 * 864e5)));
      lifetimeProGross += months * proPriceUsd;
    }
    lifetimeProGross = round2(lifetimeProGross);

    // Ingresos por compra de gcoin con plata real (reason 'gcoin_iap').
    const iapRows = await this.prisma.coinLedger.findMany({
      where: { reason: 'gcoin_iap' },
      select: { delta: true, meta: true },
    });
    let iapGcoinGross = 0;
    for (const r of iapRows) {
      const productId =
        r.meta && typeof r.meta === 'object' && 'productId' in r.meta
          ? String((r.meta as Record<string, unknown>).productId)
          : undefined;
      const pack = productId
        ? iapGcoinPackByProduct(productId)
        : IAP_GCOIN_PACKS.find((p) => p.gcoin === r.delta);
      if (pack) iapGcoinGross += Number(pack.priceHint.replace(/[^0-9.]/g, '')) || 0;
    }
    iapGcoinGross = round2(iapGcoinGross);

    const totalNetEstimate = round2(
      net(lifetimeProGross, commissionPct) + net(iapGcoinGross, commissionPct),
    );

    return {
      users: {
        total,
        free,
        pro,
        paidPro,
        grantedPro: pro - paidPro,
        conversionPct: total ? round2((pro / total) * 100) : 0,
        paidConversionPct: total ? round2((paidPro / total) * 100) : 0,
      },
      subscriptionsBySource: bySource,
      regalados,
      subscribers,
      revenue: {
        currency: 'USD',
        proPriceUsd,
        commissionPct,
        activePaidSubs: activePaid.length,
        mrrGross,
        mrrNet: net(mrrGross, commissionPct),
        iapGcoinGross,
        iapGcoinNet: net(iapGcoinGross, commissionPct),
        lifetimeProGrossEstimate: lifetimeProGross,
        lifetimeProNetEstimate: net(lifetimeProGross, commissionPct),
        totalNetEstimate,
        note:
          'Estimado: subscriptions no guarda precio ni historial de pagos. ' +
          'Ajustá PRO_PRICE_USD y STORE_COMMISSION_PCT en el .env.',
      },
    };
  }

  // ── INICIO (números sencillos para mejorar la app, con rango de fechas) ────
  async inicio(from: string, to: string) {
    const now = new Date();
    const todayK = toDayKey(now);
    const key = (daysAgo: number) => toDayKey(addDays(now, -daysAgo));
    const re = /^\d{4}-\d{2}-\d{2}$/;
    const f = re.test(from) ? from : key(6);
    const t = re.test(to) ? to : todayK;

    const [users, appDays, items, completionsRange] = await Promise.all([
      this.prisma.user.findMany({ select: { id: true, isPro: true, createdAt: true } }),
      this.prisma.appDay.findMany({ select: { userId: true, day: true } }),
      this.prisma.item.findMany({
        where: { deletedAt: null, archived: false },
        select: { userId: true, date: true, isHabit: true },
      }),
      this.prisma.completion.findMany({
        where: { day: { gte: f, lte: t } },
        select: { userId: true },
      }),
    ]);

    const activeIn = (a: string, b: string) => {
      const set = new Set<string>();
      for (const d of appDays) if (d.day >= a && d.day <= b) set.add(d.userId);
      return set.size;
    };

    // Elementos por usuario y tipo.
    const porUsuario = new Map<string, { routine: number; habit: number; event: number }>();
    for (const it of items) {
      const c = porUsuario.get(it.userId) ?? { routine: 0, habit: 0, event: 0 };
      c[itemKind(it)]++;
      porUsuario.set(it.userId, c);
    }
    const free = users.filter((u) => !u.isPro);
    const sobre = { routine: 0, habit: 0, event: 0, alguno: 0 };
    for (const u of free) {
      const c = porUsuario.get(u.id);
      if (!c) continue;
      let alguno = false;
      for (const k of ['routine', 'habit', 'event'] as const) {
        if (c[k] > FREE_LIMITS[k]) {
          sobre[k]++;
          alguno = true;
        }
      }
      if (alguno) sobre.alguno++;
    }
    const conHabitos = [...porUsuario.values()].filter((c) => c.habit > 0);
    const totalHabitos = conHabitos.reduce((a, c) => a + c.habit, 0);

    const activosRango = activeIn(f, t);
    const usuariosCompletaron = new Set(completionsRange.map((c) => c.userId)).size;

    return {
      from: f,
      to: t,
      active: { today: activeIn(todayK, todayK), last7d: activeIn(key(6), todayK), last30d: activeIn(key(29), todayK) },
      range: {
        newUsers: users.filter((u) => {
          const k = toDayKey(u.createdAt);
          return k >= f && k <= t;
        }).length,
        activeUsers: activosRango,
        completions: completionsRange.length,
        completionsPerActiveUser: activosRango
          ? round2(completionsRange.length / activosRango)
          : 0,
        usersWhoCompleted: usuariosCompletaron,
      },
      habits: {
        avgPerUser: users.length ? round2(totalHabitos / users.length) : 0,
        avgPerUserWithHabits: conHabitos.length ? round2(totalHabitos / conHabitos.length) : 0,
        usersWithHabits: conHabitos.length,
      },
      overLimit: {
        freeUsers: free.length,
        any: sobre.alguno,
        routines: sobre.routine,
        habits: sobre.habit,
        events: sobre.event,
        limits: FREE_LIMITS,
      },
    };
  }

  // ── ECONOMÍA (GCoins) ──────────────────────────────────────────────────────
  async economy() {
    const [balances, ledger] = await this.prisma.$transaction([
      this.prisma.coinBalance.findMany({ select: { currency: true, amount: true } }),
      this.prisma.coinLedger.findMany({
        orderBy: { createdAt: 'desc' },
        select: { currency: true, delta: true, reason: true, createdAt: true },
      }),
    ]);

    const circulation = { geckcoin: 0, gcoin: 0 };
    for (const b of balances) circulation[b.currency] += b.amount;

    // Emisión (delta > 0) y gasto (delta < 0) por motivo y moneda.
    type Row = { reason: string; currency: string; credited: number; debited: number; count: number };
    const byReason = new Map<string, Row>();
    for (const l of ledger) {
      const k = `${l.reason}:${l.currency}`;
      const row = byReason.get(k) ?? {
        reason: l.reason,
        currency: l.currency,
        credited: 0,
        debited: 0,
        count: 0,
      };
      if (l.delta >= 0) row.credited += l.delta;
      else row.debited += l.delta;
      row.count++;
      byReason.set(k, row);
    }

    const totalIssued = { geckcoin: 0, gcoin: 0 };
    const totalSpent = { geckcoin: 0, gcoin: 0 };
    for (const r of byReason.values()) {
      totalIssued[r.currency as 'geckcoin' | 'gcoin'] += r.credited;
      totalSpent[r.currency as 'geckcoin' | 'gcoin'] += r.debited;
    }

    return {
      circulation,
      totalIssued,
      totalSpent,
      byReason: [...byReason.values()].sort((a, b) => b.count - a.count),
      recent: ledger.slice(0, 40),
    };
  }

  // ── ENGAGEMENT ─────────────────────────────────────────────────────────────
  async engagement() {
    const [byUser, userCount, habitCount, completionCount] = await Promise.all([
      this.appDaysByUser(),
      this.prisma.user.count(),
      this.prisma.item.count({ where: { isHabit: true, deletedAt: null } }),
      this.prisma.completion.count(),
    ]);

    const streaks = [...byUser.values()].map((days) => connectionStreak(days));
    const withStreak = streaks.filter((s) => s > 0);

    const buckets = [
      { label: '0', count: userCount - withStreak.length },
      { label: '1–2', count: streaks.filter((s) => s >= 1 && s <= 2).length },
      { label: '3–6', count: streaks.filter((s) => s >= 3 && s <= 6).length },
      { label: '7–29', count: streaks.filter((s) => s >= 7 && s <= 29).length },
      { label: '30+', count: streaks.filter((s) => s >= 30).length },
    ];

    return {
      users: userCount,
      habitsCreated: habitCount,
      habitsCompleted: completionCount,
      avgStreak: withStreak.length
        ? round2(withStreak.reduce((a, b) => a + b, 0) / withStreak.length)
        : 0,
      maxStreak: streaks.length ? Math.max(...streaks) : 0,
      usersWith3plus: streaks.filter((s) => s >= 3).length,
      usersWith7plus: streaks.filter((s) => s >= 7).length,
      usersWith30plus: streaks.filter((s) => s >= 30).length,
      avgHabitsPerUser: userCount ? round2(habitCount / userCount) : 0,
      streakBuckets: buckets,
    };
  }
}
