import type { Completion, HabitTarget, Item, Weekday } from "@recallyah/schemas";
import { addDays, dayKeyToDate, startOfWeek, toDayKey, todayKey, weekdayOf } from "./dates";
import { isScheduledOn, timesPerDayOf } from "./lens";

// Métricas de Hábitos portadas de frontend/src/domain/metrics.ts.

const MAX_LOOKBACK_DAYS = 400; // tope de seguridad para escaneos de rachas

export function defaultTarget(item: Item): HabitTarget {
  return item.target ?? { type: "daily" };
}

// ¿Este día cuenta como "día que el target exigía"?
export function isTargetDay(target: HabitTarget, weekday: Weekday): boolean {
  switch (target.type) {
    case "specific_days":
      return (target.days ?? []).includes(weekday);
    case "daily":
    case "days_per_week":
    default:
      // days_per_week: cualquier día es elegible; el conteo se valida por semana.
      return true;
  }
}

// ÍNDICE de completions: "itemId|day" → veces hechas.
//
// Sin esto, cada card llamaba a completionCountOf, que es un .find() LINEAL sobre
// TODAS las completions del usuario (~950 y creciendo) — y lo hacía en cada
// render, por card. Con 30 cards visibles eran ~28.000 comparaciones por pasada
// de render, varias veces por toque. El índice se construye UNA vez por snapshot
// (en un useMemo colgado de `completions`) y las lecturas pasan a O(1).
export type CompletionIndex = ReadonlyMap<string, number>;

const cellKey = (itemId: string, day: string) => `${itemId}|${day}`;

export function buildCompletionIndex(completions: Completion[]): CompletionIndex {
  const m = new Map<string, number>();
  for (const c of completions) m.set(cellKey(c.itemId, c.day), c.count ?? 1);
  return m;
}

/** Veces hechas en un día concreto, por índice (O(1)). */
export function countOf(index: CompletionIndex, itemId: string, day: string): number {
  return index.get(cellKey(itemId, day)) ?? 0;
}

// Veces hechas en un día concreto (0 si no hay marca). Escaneo lineal: usalo solo
// fuera del render (o donde no haya índice a mano). En listas, usá countOf.
export function completionCountOf(
  itemId: string,
  day: string,
  completions: Completion[],
): number {
  const c = completions.find((x) => x.itemId === itemId && x.day === day);
  return c ? (c.count ?? 1) : 0;
}

export function timerEndsAtOf(
  itemId: string,
  day: string,
  completions: Completion[],
): string | undefined {
  return completions.find((x) => x.itemId === itemId && x.day === day)?.timerEndsAt ?? undefined;
}

// Set de DayKeys donde el hábito quedó COMPLETO ese día (count >= veces/día).
// Es lo que cuenta para mejor racha, consistencia y heatmap.
export function completedDaysOf(item: Item, completions: Completion[]): Set<string> {
  const target = timesPerDayOf(item);
  const s = new Set<string>();
  for (const c of completions) {
    if (c.itemId === item.id && (c.count ?? 1) >= target) s.add(c.day);
  }
  return s;
}

function completionsInWeek(weekStart: Date, days: Set<string>): number {
  let n = 0;
  for (let i = 0; i < 7; i++) {
    if (days.has(toDayKey(addDays(weekStart, i)))) n++;
  }
  return n;
}

// Mejor racha histórica: el run consecutivo más largo de días target completados.
export function bestStreak(item: Item, completions: Completion[]): number {
  const target = defaultTarget(item);
  const days = completedDaysOf(item, completions);
  if (days.size === 0) return 0;

  if (target.type === "days_per_week") {
    return bestWeeklyStreak(target.count ?? 1, days);
  }

  const sorted = [...days].sort();
  const first = dayKeyToDate(sorted[0]);
  const today = new Date();

  let best = 0;
  let run = 0;
  let cursor = new Date(first);
  for (let i = 0; i < MAX_LOOKBACK_DAYS * 2 && cursor <= today; i++) {
    if (isTargetDay(target, weekdayOf(cursor))) {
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

// Consistencia 30d: días target completados en los últimos 30 / días target * 100.
export function consistency30d(item: Item, completions: Completion[]): number {
  const target = defaultTarget(item);
  const days = completedDaysOf(item, completions);
  const today = new Date();

  if (target.type === "days_per_week") {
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

// Mapa de calor: últimos N días, del más antiguo al más reciente. Cada celda
// lleva la intensidad (0..3 según veces hechas / objetivo) para mostrar avance
// parcial en hábitos de varias veces/día.
export interface HeatCell {
  day: string;
  done: boolean; // completó el objetivo del día (count >= veces/día)
  level: 0 | 1 | 2 | 3;
  count: number;
  target: number; // veces/día del hábito
  isTarget: boolean;
  weekday: Weekday;
}

// Por índice (O(span)). El de abajo es el mismo cálculo desde el array crudo.
export function heatmapFrom(item: Item, index: CompletionIndex, span: number): HeatCell[] {
  const target = defaultTarget(item);
  const perDay = timesPerDayOf(item);
  const today = new Date();
  const cells: HeatCell[] = [];
  for (let i = span - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    const key = toDayKey(d);
    const wd = weekdayOf(d);
    const count = countOf(index, item.id, key);
    const ratio = perDay > 0 ? Math.min(count, perDay) / perDay : 0;
    const level: HeatCell["level"] = ratio <= 0 ? 0 : ratio >= 1 ? 3 : ratio >= 0.5 ? 2 : 1;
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

/** Igual, desde el array crudo (pantallas que ya lo tienen y llaman una sola vez). */
export function heatmap(item: Item, completions: Completion[], span: number): HeatCell[] {
  return heatmapFrom(item, buildCompletionIndex(completions), span);
}

export interface TodayProgress {
  done: number;
  total: number;
  ratio: number; // 0..1
}

// Cumplimiento de HOY sobre los items programados hoy: hechos / programados.
export function todayProgress(items: Item[], completions: Completion[]): TodayProgress {
  const tKey = todayKey();
  const wd = weekdayOf(new Date());
  const scheduled = items.filter((it) => !it.archived && isScheduledOn(it, wd));
  const doneSet = new Set(completions.filter((c) => c.day === tKey).map((c) => c.itemId));
  const done = scheduled.filter((it) => doneSet.has(it.id)).length;
  const total = scheduled.length;
  return { done, total, ratio: total === 0 ? 0 : done / total };
}

export type Trend = "up" | "down" | "flat";

// Tendencia simple: completions de hábitos esta semana vs la pasada.
export function weeklyTrend(items: Item[], completions: Completion[]): Trend {
  const thisWeek = startOfWeek(new Date());
  const lastWeek = addDays(thisWeek, -7);
  const habitIds = new Set(
    items.filter((it) => it.isHabit && !it.archived).map((it) => it.id),
  );
  let cur = 0;
  let prev = 0;
  for (const c of completions) {
    if (!habitIds.has(c.itemId)) continue;
    const d = dayKeyToDate(c.day);
    if (d >= thisWeek) cur++;
    else if (d >= lastWeek && d < thisWeek) prev++;
  }
  if (cur > prev) return "up";
  if (cur < prev) return "down";
  return "flat";
}
