import type { DataSnapshot, Item } from "@recallyah/schemas";
import { addDays, dayKeyToDate, startOfWeek, toDayKey } from "../../domain/dates";
import { timesPerDayOf } from "../../domain/lens";
import { XP_BY_KIND, XP_START_DAY } from "../../domain/pet";

// Números de la pantalla de la racha (spec 6.1): avances de la semana (lunes a
// domingo), comparación día por día con la semana pasada y XP de la semana.

export interface WeekStats {
  rutinas: number;
  habitos: number;
  xp: number;
  /** Completados por día (lunes..domingo). */
  porDia: number[];
}

function kind(it: Item): "habit" | "routine" | "event" {
  return it.date ? "event" : it.isHabit ? "habit" : "routine";
}

export function weekStats(snap: DataSnapshot | undefined, weekStart: Date): WeekStats {
  const out: WeekStats = { rutinas: 0, habitos: 0, xp: 0, porDia: [0, 0, 0, 0, 0, 0, 0] };
  if (!snap) return out;
  const items = new Map(snap.items.map((i) => [i.id, i]));
  const days = Array.from({ length: 7 }, (_, i) => toDayKey(addDays(weekStart, i)));
  const idx = new Map(days.map((d, i) => [d, i]));
  for (const c of snap.completions) {
    const i = idx.get(c.day);
    const it = items.get(c.itemId);
    if (i == null || !it || c.count < timesPerDayOf(it)) continue;
    const k = kind(it);
    out.porDia[i]++;
    if (k === "routine") out.rutinas++;
    if (k === "habit") out.habitos++;
    if (c.day >= XP_START_DAY) out.xp += XP_BY_KIND[k];
  }
  return out;
}

export function thisAndLastWeek(snap: DataSnapshot | undefined, today: string) {
  const start = startOfWeek(dayKeyToDate(today));
  return { actual: weekStats(snap, start), pasada: weekStats(snap, addDays(start, -7)) };
}
