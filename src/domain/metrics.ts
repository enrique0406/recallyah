import type { Completion, HabitTarget, Item, Weekday } from './types';
import { addDays, dayKeyToDate, startOfWeek, toDayKey, todayKey, weekdayOf } from './dates';
import { isScheduledOn } from './lens';

// ---------------------------------------------------------------------------
// Índices auxiliares
// ---------------------------------------------------------------------------

// Set de DayKeys completados para un item dado.
export function completionDaysOf(itemId: string, completions: Completion[]): Set<string> {
  const s = new Set<string>();
  for (const c of completions) if (c.itemId === itemId) s.add(c.day);
  return s;
}

// ¿Este día cuenta como "día que el target exigía"?
function isTargetDay(target: HabitTarget, weekday: Weekday): boolean {
  switch (target.type) {
    case 'specific_days':
      return (target.days ?? []).includes(weekday);
    case 'daily':
    case 'days_per_week':
    default:
      // days_per_week: cualquier día es elegible; el conteo se valida por semana.
      return true;
  }
}

function defaultTarget(item: Item): HabitTarget {
  return item.target ?? { type: 'daily' };
}

const MAX_LOOKBACK_DAYS = 400; // tope de seguridad para el escaneo de rachas

// ---------------------------------------------------------------------------
// Cumplimiento de hoy (§5) — sobre las rutinas del día, no sobre hábitos.
//   items_de_hoy_palomeados / items_de_hoy_programados
// ---------------------------------------------------------------------------
export interface TodayProgress {
  done: number;
  total: number;
  ratio: number; // 0..1
}

export function todayProgress(items: Item[], completions: Completion[]): TodayProgress {
  const tKey = todayKey();
  const wd = weekdayOf(new Date());
  const scheduled = items.filter((it) => !it.archived && isScheduledOn(it, wd));
  const doneSet = new Set(completions.filter((c) => c.day === tKey).map((c) => c.itemId));
  const done = scheduled.filter((it) => doneSet.has(it.id)).length;
  const total = scheduled.length;
  return { done, total, ratio: total === 0 ? 0 : done / total };
}

// ---------------------------------------------------------------------------
// Racha actual (§5)
// días consecutivos *que el target exigía* con Completion, contando hacia
// atrás desde hoy (o desde ayer si hoy todavía no toca / no se ha hecho).
// ---------------------------------------------------------------------------
export function currentStreak(item: Item, completions: Completion[]): number {
  const target = defaultTarget(item);
  const days = completionDaysOf(item.id, completions);
  if (target.type === 'days_per_week') {
    return weeklyStreak(target.count ?? 1, days);
  }

  let streak = 0;
  let cursor = new Date();

  // Si hoy es día target y aún no se hizo, no rompe: empezamos desde ayer.
  if (isTargetDay(target, weekdayOf(cursor)) && !days.has(toDayKey(cursor))) {
    cursor = addDays(cursor, -1);
  }

  for (let i = 0; i < MAX_LOOKBACK_DAYS; i++) {
    const wd = weekdayOf(cursor);
    if (isTargetDay(target, wd)) {
      if (days.has(toDayKey(cursor))) streak++;
      else break;
    }
    cursor = addDays(cursor, -1);
  }
  return streak;
}

// Racha en semanas para days_per_week: semanas consecutivas (hacia atrás)
// que alcanzaron el conteo. La semana en curso no rompe si aún no llega.
function weeklyStreak(count: number, days: Set<string>): number {
  let streak = 0;
  let weekStart = startOfWeek(new Date());

  // Semana en curso: si aún no llega al conteo, no penaliza; se evalúa desde la anterior.
  if (completionsInWeek(weekStart, days) < count) {
    weekStart = addDays(weekStart, -7);
  }

  for (let i = 0; i < 80; i++) {
    if (completionsInWeek(weekStart, days) >= count) streak++;
    else break;
    weekStart = addDays(weekStart, -7);
  }
  return streak;
}

function completionsInWeek(weekStart: Date, days: Set<string>): number {
  let n = 0;
  for (let i = 0; i < 7; i++) {
    if (days.has(toDayKey(addDays(weekStart, i)))) n++;
  }
  return n;
}

// ---------------------------------------------------------------------------
// Mejor racha histórica (§5)
// ---------------------------------------------------------------------------
export function bestStreak(item: Item, completions: Completion[]): number {
  const target = defaultTarget(item);
  const days = completionDaysOf(item.id, completions);
  if (days.size === 0) return 0;

  if (target.type === 'days_per_week') {
    return bestWeeklyStreak(target.count ?? 1, days);
  }

  const sorted = [...days].sort();
  const first = dayKeyToDate(sorted[0]);
  const today = new Date();

  let best = 0;
  let run = 0;
  let cursor = new Date(first);
  for (let i = 0; i < MAX_LOOKBACK_DAYS * 2 && cursor <= today; i++) {
    const wd = weekdayOf(cursor);
    if (isTargetDay(target, wd)) {
      if (days.has(toDayKey(cursor))) {
        run++;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    }
    cursor = addDays(cursor, 1);
  }
  return best;
}

function bestWeeklyStreak(count: number, days: Set<string>): number {
  const sorted = [...days].sort();
  let weekStart = startOfWeek(dayKeyToDate(sorted[0]));
  const today = new Date();
  let best = 0;
  let run = 0;
  for (let i = 0; i < 200 && weekStart <= today; i++) {
    if (completionsInWeek(weekStart, days) >= count) {
      run++;
      if (run > best) best = run;
    } else {
      run = 0;
    }
    weekStart = addDays(weekStart, 7);
  }
  return best;
}

// ---------------------------------------------------------------------------
// Consistencia 30d (§5)
// completions_en_dias_target_ultimos_30 / dias_target_ultimos_30 * 100 (entero)
// ---------------------------------------------------------------------------
export function consistency30d(item: Item, completions: Completion[]): number {
  const target = defaultTarget(item);
  const days = completionDaysOf(item.id, completions);
  const today = new Date();

  if (target.type === 'days_per_week') {
    const count = target.count ?? 1;
    const targetDays = Math.round((30 / 7) * count);
    let hit = 0;
    for (let i = 0; i < 30; i++) {
      if (days.has(toDayKey(addDays(today, -i)))) hit++;
    }
    if (targetDays === 0) return 0;
    return Math.round((Math.min(hit, targetDays) / targetDays) * 100);
  }

  let targetDays = 0;
  let hit = 0;
  for (let i = 0; i < 30; i++) {
    const d = addDays(today, -i);
    if (isTargetDay(target, weekdayOf(d))) {
      targetDays++;
      if (days.has(toDayKey(d))) hit++;
    }
  }
  if (targetDays === 0) return 0;
  return Math.round((hit / targetDays) * 100);
}

// ---------------------------------------------------------------------------
// Mapa de calor (§5): últimos N días, cada celda = ¿hubo Completion?
// Devuelve del más antiguo al más reciente (hoy al final).
// ---------------------------------------------------------------------------
export interface HeatCell {
  day: string;
  done: boolean;
  isTarget: boolean;
  weekday: Weekday;
}

export function heatmap(item: Item, completions: Completion[], span: number): HeatCell[] {
  const target = defaultTarget(item);
  const days = completionDaysOf(item.id, completions);
  const today = new Date();
  const cells: HeatCell[] = [];
  for (let i = span - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    const key = toDayKey(d);
    const wd = weekdayOf(d);
    cells.push({
      day: key,
      done: days.has(key),
      isTarget: isTargetDay(target, wd),
      weekday: wd,
    });
  }
  return cells;
}

// ---------------------------------------------------------------------------
// Tendencia simple de la semana (§6.3): completions esta semana vs la pasada.
// ---------------------------------------------------------------------------
export type Trend = 'up' | 'down' | 'flat';

export function weeklyTrend(items: Item[], completions: Completion[]): Trend {
  const thisWeek = startOfWeek(new Date());
  const lastWeek = addDays(thisWeek, -7);
  const habitIds = new Set(items.filter((it) => it.isHabit && !it.archived).map((it) => it.id));
  let cur = 0;
  let prev = 0;
  for (const c of completions) {
    if (!habitIds.has(c.itemId)) continue;
    const d = dayKeyToDate(c.day);
    if (d >= thisWeek) cur++;
    else if (d >= lastWeek && d < thisWeek) prev++;
  }
  if (cur > prev) return 'up';
  if (cur < prev) return 'down';
  return 'flat';
}
