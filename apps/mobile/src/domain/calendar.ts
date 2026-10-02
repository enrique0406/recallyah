import type { Completion, Item } from "@recallyah/schemas";
import { addDays, startOfWeek, toDayKey, weekdayOf } from "./dates";
import { isScheduledOn } from "./lens";

// Un evento con `date` aparece solo en ese día; una rutina/hábito se proyecta
// por weekday. Misma regla que el tab Calendario y el widget de hoy.
export function eventsForDate(items: readonly Item[], date: Date): Item[] {
  const wd = weekdayOf(date);
  const key = toDayKey(date);
  return items.filter((it) => (it.date ? it.date === key : isScheduledOn(it, wd)));
}

// Días con al menos un Completion de un hábito → “río de fuego” naranja.
export function habitFireDays(
  items: readonly Item[],
  completions: readonly Completion[],
): Set<string> {
  const habitIds = new Set<string>();
  for (const it of items) if (it.isHabit) habitIds.add(it.id);
  const days = new Set<string>();
  for (const c of completions) if (habitIds.has(c.itemId)) days.add(c.day);
  return days;
}

export function weekDays(start: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Semanas (lunes primero) centradas en `center`. */
export function weeksAround(center: Date, before = 2, after = 2): Date[][] {
  const start = startOfWeek(addDays(center, -7 * before));
  const out: Date[][] = [];
  let cursor = start;
  for (let w = 0; w < before + after + 1; w++) {
    out.push(weekDays(cursor));
    cursor = addDays(cursor, 7);
  }
  return out;
}
