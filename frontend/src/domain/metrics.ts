import type { Completion, HabitTarget, Item, Weekday } from './types';
import { addDays, dayKeyToDate, startOfWeek, toDayKey, todayKey, weekdayOf } from './dates';
import { isScheduledOn, timesPerDayOf } from './lens';

// ---------------------------------------------------------------------------
// Índices auxiliares
// ---------------------------------------------------------------------------

// Set de DayKeys con AL MENOS una marca para un item (cualquier count >= 1).
export function completionDaysOf(itemId: string, completions: Completion[]): Set<string> {
  const s = new Set<string>();
  for (const c of completions) if (c.itemId === itemId) s.add(c.day);
  return s;
}

// Veces hechas en un día concreto (0 si no hay marca).
export function completionCountOf(
  itemId: string,
  day: string,
  completions: Completion[],
): number {
  const c = completions.find((x) => x.itemId === itemId && x.day === day);
  return c ? (c.count ?? 1) : 0;
}

// Set de DayKeys donde el hábito quedó COMPLETO ese día (count >= veces/día).
// Esto es lo que cuenta para rachas, heatmap y consistencia.
export function completedDaysOf(item: Item, completions: Completion[]): Set<string> {
  const target = timesPerDayOf(item);
  const s = new Set<string>();
  for (const c of completions) {
    if (c.itemId === item.id && (c.count ?? 1) >= target) s.add(c.day);
  }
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
  done: number; // hábitos COMPLETOS hoy (llegaron a N/N)
  total: number; // hábitos programados hoy
  ratio: number; // 0..1 por PUNTOS: Σ min(veces, objetivo) / Σ objetivo
}

// Cada repetición cuenta como un punto: el anillo se llena por puntos, y el
// "X de Y" muestra hábitos completos (N/N). Así un hábito de 3 veces aporta
// más al progreso del día y se ve el avance parcial.
export function todayProgress(items: Item[], completions: Completion[]): TodayProgress {
  const tKey = todayKey();
  const wd = weekdayOf(new Date());
  const scheduled = items.filter((it) => !it.archived && isScheduledOn(it, wd));
  let donePts = 0;
  let totalPts = 0;
  let doneHabits = 0;
  for (const it of scheduled) {
    const target = timesPerDayOf(it);
    const c = Math.min(completionCountOf(it.id, tKey, completions), target);
    donePts += c;
    totalPts += target;
    if (c >= target) doneHabits++;
  }
  return {
    done: doneHabits,
    total: scheduled.length,
    ratio: totalPts === 0 ? 0 : donePts / totalPts,
  };
}

// ---------------------------------------------------------------------------
// Racha actual (§5)
// días consecutivos *que el target exigía* con Completion, contando hacia
// atrás desde hoy (o desde ayer si hoy todavía no toca / no se ha hecho).
// ---------------------------------------------------------------------------
export function currentStreak(item: Item, completions: Completion[]): number {
  const target = defaultTarget(item);
  const days = completedDaysOf(item, completions);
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
  const days = completedDaysOf(item, completions);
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
  const days = completedDaysOf(item, completions);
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
// Mapa de calor (§5): últimos N días. Cada celda lleva la INTENSIDAD del día
// (nivel 0..3 según veces hechas / objetivo) para mostrar avance parcial en
// hábitos de varias veces/día. Devuelve del más antiguo al más reciente.
// ---------------------------------------------------------------------------
export interface HeatCell {
  day: string;
  done: boolean; // completó el objetivo del día (count >= veces/día)
  level: 0 | 1 | 2 | 3; // 0 sin nada · 1 poco · 2 medio · 3 completo
  count: number; // veces hechas ese día
  target: number; // veces/día del hábito
  isTarget: boolean;
  weekday: Weekday;
}

export function heatmap(item: Item, completions: Completion[], span: number): HeatCell[] {
  const target = defaultTarget(item);
  const perDay = timesPerDayOf(item);
  const today = new Date();
  const cells: HeatCell[] = [];
  for (let i = span - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    const key = toDayKey(d);
    const wd = weekdayOf(d);
    const count = completionCountOf(item.id, key, completions);
    const ratio = perDay > 0 ? Math.min(count, perDay) / perDay : 0;
    const level: HeatCell['level'] = ratio <= 0 ? 0 : ratio >= 1 ? 3 : ratio >= 0.5 ? 2 : 1;
    cells.push({
      day: key,
      done: ratio >= 1,
      level,
      count,
      target: perDay,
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
    const n = c.count ?? 1; // cada repetición suma
    const d = dayKeyToDate(c.day);
    if (d >= thisWeek) cur += n;
    else if (d >= lastWeek && d < thisWeek) prev += n;
  }
  if (cur > prev) return 'up';
  if (cur < prev) return 'down';
  return 'flat';
}
