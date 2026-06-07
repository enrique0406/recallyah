// Métricas de dominio portadas desde src/domain/metrics.ts y pet.ts del frontend.
// Funciones PURAS (sin I/O). Trabajan sobre entidades de dominio.
import type { HabitTarget, Weekday } from '../../../core/domain/types';
import type { ItemEntity } from '../../items/domain/item.entity';
import {
  addDays,
  dayKeyToDate,
  startOfWeek,
  toDayKey,
  weekdayOf,
} from '../../../core/domain/dates';

export interface CompletionLike {
  itemId: string;
  day: string;
}

const MAX_LOOKBACK_DAYS = 400;

function completionDaysOf(itemId: string, completions: CompletionLike[]): Set<string> {
  const s = new Set<string>();
  for (const c of completions) if (c.itemId === itemId) s.add(c.day);
  return s;
}

function defaultTarget(item: ItemEntity): HabitTarget {
  return item.target ?? { type: 'daily' };
}

function isTargetDay(target: HabitTarget, weekday: Weekday): boolean {
  switch (target.type) {
    case 'specific_days':
      return (target.days ?? []).includes(weekday);
    default:
      return true;
  }
}

function completionsInWeek(weekStart: Date, days: Set<string>): number {
  let n = 0;
  for (let i = 0; i < 7; i++) {
    if (days.has(toDayKey(addDays(weekStart, i)))) n++;
  }
  return n;
}

function weeklyStreak(count: number, days: Set<string>): number {
  let streak = 0;
  let weekStart = startOfWeek(new Date());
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

export function currentStreak(item: ItemEntity, completions: CompletionLike[]): number {
  const target = defaultTarget(item);
  const days = completionDaysOf(item.id, completions);
  if (target.type === 'days_per_week') {
    return weeklyStreak(target.count ?? 1, days);
  }

  let streak = 0;
  let cursor = new Date();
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

export function bestStreak(item: ItemEntity, completions: CompletionLike[]): number {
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

export function consistency30d(item: ItemEntity, completions: CompletionLike[]): number {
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

export interface HeatCell {
  day: string;
  done: boolean;
  isTarget: boolean;
  weekday: Weekday;
}

export function heatmap(
  item: ItemEntity,
  completions: CompletionLike[],
  span: number,
): HeatCell[] {
  const target = defaultTarget(item);
  const days = completionDaysOf(item.id, completions);
  const today = new Date();
  const cells: HeatCell[] = [];
  for (let i = span - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    const key = toDayKey(d);
    const wd = weekdayOf(d);
    cells.push({ day: key, done: days.has(key), isTarget: isTargetDay(target, wd), weekday: wd });
  }
  return cells;
}

// --- Métricas de la mascota ---

export function fulfilledDayCount(
  items: ItemEntity[],
  completions: CompletionLike[],
): number {
  const habitIds = new Set(items.filter((it) => it.isHabit).map((it) => it.id));
  const days = new Set<string>();
  for (const c of completions) if (habitIds.has(c.itemId)) days.add(c.day);
  return days.size;
}

export function petPoints(items: ItemEntity[], completions: CompletionLike[]): number {
  const habitIds = new Set(items.filter((it) => it.isHabit).map((it) => it.id));
  let n = 0;
  for (const c of completions) if (habitIds.has(c.itemId)) n++;
  return n;
}

export function connectionStreak(appDays: string[]): number {
  const set = new Set(appDays);
  let cursor = new Date();
  if (!set.has(toDayKey(cursor))) cursor = addDays(cursor, -1);
  let streak = 0;
  for (let i = 0; i < 3650; i++) {
    if (!set.has(toDayKey(cursor))) break;
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
