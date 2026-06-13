import { Inject, Injectable } from '@nestjs/common';
import { ListItemsUseCase } from '../../items/application/use-cases/item.use-cases';
import { ListCompletionsUseCase } from '../../completions/application/use-cases/completion.use-cases';
import { GetPetUseCase } from '../../pet/application/use-cases/pet.use-cases';
import { ListAppDaysUseCase } from '../../app-days/application/use-cases/app-day.use-cases';
import { currentStreak, type CompletionLike } from '../../metrics/domain/metrics';
import type { ItemEntity } from '../../items/domain/item.entity';
import type { Weekday } from '../../../core/domain/types';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from '../domain/notification.repository.port';
import {
  SKIN_NAMES,
  SKIN_THRESHOLDS,
  MILESTONES,
  type UserHabitContext,
} from '../domain/notification.types';
import { localNow } from '../domain/tz';

// Fases del gecko (espejo del front domain/pet.ts): puntos acumulados por fase.
const PHASE_BOUNDS = [0, 80, 160, 270];

export interface BuiltContext {
  ctx: UserHabitContext;
  // Skins recién cruzados que el servicio debe persistir (jamás se pierden).
  newlyUnlockedSkins: string[];
}

@Injectable()
export class ContextBuilderService {
  constructor(
    private readonly listItems: ListItemsUseCase,
    private readonly listCompletions: ListCompletionsUseCase,
    private readonly getPet: GetPetUseCase,
    private readonly listAppDays: ListAppDaysUseCase,
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repo: NotificationRepository,
  ) {}

  // Arma el contexto de decisión para un usuario, en SU hora local.
  async build(userId: string): Promise<BuiltContext | null> {
    const meta = await this.repo.getUserMeta(userId);
    if (!meta) return null;

    const [items, completions, pet, appDays, state, unlocked] = await Promise.all([
      this.listItems.execute(userId),
      this.listCompletions.execute(userId),
      this.getPet.execute(userId),
      this.listAppDays.execute(userId),
      this.repo.getState(userId),
      this.repo.getUnlockedSkins(userId),
    ]);

    const now = localNow(meta.timezone);
    const todayWd = now.weekday as Weekday;
    const comps: CompletionLike[] = completions.map((c) => ({ itemId: c.itemId, day: c.day }));
    const doneDays = new Set(comps.map((c) => `${c.itemId}|${c.day}`));

    const activeHabits = items.filter((it) => it.isHabit && !it.archived);
    const dueHabits = activeHabits.filter((it) => isDueOn(it, todayWd));
    const dueHabitIds = new Set(dueHabits.map((it) => it.id));

    const totalToday = dueHabits.length;
    const doneToday = dueHabits.filter((it) => doneDays.has(`${it.id}|${now.day}`)).length;

    // Silencio inteligente: ¿se completó TODO lo de hoy antes de mediodía local?
    // Requiere que cada completion de hoy tenga completedAt (filas viejas = null
    // → se tratan como false, no se suprime la notificación de tarde).
    let completedBeforeNoon = false;
    if (totalToday > 0 && doneToday === totalToday) {
      const todayComps = completions.filter(
        (c) => c.day === now.day && dueHabitIds.has(c.itemId),
      );
      completedBeforeNoon =
        todayComps.length === totalToday &&
        todayComps.every(
          (c) => c.completedAt != null && localNow(meta.timezone, c.completedAt).hour < 12,
        );
    }

    // Racha del usuario = la mejor entre sus hábitos (la que querría proteger).
    // Se ancla en el día LOCAL del usuario (now.day), igual que doneToday, para
    // no desincronizar con currentStreak de métricas (que usa la hora del server).
    let streak = 0;
    let topPending: { text: string; streak: number } | null = null;
    for (const h of activeHabits) {
      const s = tzCurrentStreak(h, comps, now.day);
      if (s > streak) streak = s;
      const pendingToday = dueHabits.includes(h) && !doneDays.has(`${h.id}|${now.day}`);
      if (pendingToday && (!topPending || s > topPending.streak)) {
        topPending = { text: h.text, streak: s };
      }
    }

    // Evolución del gecko: puntos hacia el final de la fase actual.
    const points = pet.puntos ?? 0;
    const phaseIdx = phaseIndex(points); // 0..2
    const phaseStart = PHASE_BOUNDS[phaseIdx];
    const phaseEnd = PHASE_BOUNDS[phaseIdx + 1] ?? PHASE_BOUNDS[PHASE_BOUNDS.length - 1];
    const pointsToNextPhase = Math.max(0, phaseEnd - points);
    const phaseThreshold = Math.max(1, phaseEnd - phaseStart);
    const nextPhaseLabel = `fase ${Math.min(phaseIdx + 2, PHASE_BOUNDS.length - 1)}`;

    // Días sin abrir la app.
    const daysAbsent = computeDaysAbsent(appDays, now.day);

    // Hito alcanzado: aproximación v1 — si la racha actual es exactamente un
    // hito, se trata como recién alcanzado.
    // TODO(histórico-rachas): detectar "ayer" con precisión requiere guardar la
    // racha por día (o recomputar la racha al cierre de ayer) para no recelebrar
    // si el usuario mantiene la racha en el mismo valor varios días.
    const milestoneReachedYesterday = MILESTONES.includes(
      streak as (typeof MILESTONES)[number],
    )
      ? streak
      : null;

    // Skins: próximo por desbloquear y los recién cruzados (a persistir).
    const unlockedSet = new Set(unlocked);
    const newlyUnlockedSkins = SKIN_THRESHOLDS.filter(
      (t) => streak >= t && !unlockedSet.has(String(t)),
    ).map(String);
    const nextThreshold = SKIN_THRESHOLDS.find((t) => streak < t) ?? null;
    const daysToNextSkin = nextThreshold === null ? null : nextThreshold - streak;
    const nextSkinName = nextThreshold === null ? null : (SKIN_NAMES[nextThreshold] ?? null);
    const skinUnlockedYesterday =
      newlyUnlockedSkins.length > 0
        ? (SKIN_NAMES[Number(newlyUnlockedSkins[newlyUnlockedSkins.length - 1])] ?? null)
        : null;

    // Resumen semanal (últimos 7 días locales sobre hábitos).
    const { weeklyDone, weeklyTotal } = weeklySummary(activeHabits, doneDays, now.day);

    const ctx: UserHabitContext = {
      userId,
      locale: meta.locale === 'en' ? 'en' : 'es',
      timezone: meta.timezone,
      streak,
      doneToday,
      totalToday,
      completedBeforeNoon,
      pointsToNextPhase,
      phaseThreshold,
      nextPhaseLabel,
      daysAbsent,
      milestoneReachedYesterday,
      characterId: meta.characterId,
      daysToNextSkin,
      nextSkinName,
      skinUnlockedYesterday,
      pushesSentToday: state.pushesSentToday,
      topPendingHabit: topPending?.text ?? null,
      weeklyDone,
      weeklyTotal,
      variantCursor: state.variantCursor,
    };

    return { ctx, newlyUnlockedSkins };
  }
}

// Weekday (0=dom..6=sáb) de una clave "YYYY-MM-DD". Mediodía UTC evita bordes DST.
function dayKeyWeekday(key: string): Weekday {
  return new Date(`${key}T12:00:00Z`).getUTCDay() as Weekday;
}
function prevDayKey(key: string): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// Racha actual anclada a un día LOCAL (todayKey), sobre claves de día (sin la
// hora del server). Espejo de metrics.currentStreak pero tz-consistente. Para
// days_per_week (racha por semanas, no por días) cae al cálculo de métricas: el
// borde de día no afecta el conteo semanal.
function tzCurrentStreak(
  item: ItemEntity,
  comps: CompletionLike[],
  todayKey: string,
): number {
  const target = item.target ?? { type: 'daily' as const };
  if (target.type === 'days_per_week') return currentStreak(item, comps);

  const days = new Set(comps.filter((c) => c.itemId === item.id).map((c) => c.day));
  const isTargetDay = (k: string) =>
    target.type === 'specific_days' ? (target.days ?? []).includes(dayKeyWeekday(k)) : true;

  let cursor = todayKey;
  // Si hoy es día objetivo y aún no se hizo, no rompe: arranca desde ayer.
  if (isTargetDay(cursor) && !days.has(cursor)) cursor = prevDayKey(cursor);

  let streak = 0;
  for (let i = 0; i < 400; i++) {
    if (isTargetDay(cursor)) {
      if (days.has(cursor)) streak++;
      else break;
    }
    cursor = prevDayKey(cursor);
  }
  return streak;
}

function phaseIndex(points: number): number {
  if (points >= PHASE_BOUNDS[2]) return 2;
  if (points >= PHASE_BOUNDS[1]) return 1;
  return 0;
}

// ¿El hábito aplica hoy? daily/days_per_week → todos los días; specific_days →
// solo los días marcados. Sin target → diario.
function isDueOn(item: ItemEntity, weekday: Weekday): boolean {
  const t = item.target;
  if (!t || t.type === 'daily' || t.type === 'days_per_week') return true;
  if (t.type === 'specific_days') return (t.days ?? []).includes(weekday);
  return true;
}

function computeDaysAbsent(appDays: string[], today: string): number {
  if (appDays.includes(today)) return 0;
  if (appDays.length === 0) return 0;
  const last = [...appDays].sort().pop() as string;
  const ms = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`);
  return Math.max(0, Math.round(ms / 86_400_000));
}

function weeklySummary(
  habits: ItemEntity[],
  doneDays: Set<string>,
  today: string,
): { weeklyDone: number; weeklyTotal: number } {
  let weeklyDone = 0;
  let weeklyTotal = 0;
  const base = Date.parse(`${today}T00:00:00Z`);
  for (let i = 0; i < 7; i++) {
    const d = new Date(base - i * 86_400_000);
    const dayKey = d.toISOString().slice(0, 10);
    const wd = d.getUTCDay() as Weekday;
    for (const h of habits) {
      if (!isDueOn(h, wd)) continue;
      weeklyTotal++;
      if (doneDays.has(`${h.id}|${dayKey}`)) weeklyDone++;
    }
  }
  return { weeklyDone, weeklyTotal };
}
