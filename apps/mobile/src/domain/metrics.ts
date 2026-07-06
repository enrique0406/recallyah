import type { Completion, Item } from "@recallyah/schemas";
import { addDays, dayKeyToDate, startOfWeek, todayKey, weekdayOf } from "./dates";
import { isScheduledOn } from "./lens";

// Métricas de Hábitos portadas de frontend/src/domain/metrics.ts.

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
