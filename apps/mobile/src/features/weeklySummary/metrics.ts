import type { Completion, Item, Weekday } from "@recallyah/schemas";
import { addDays, startOfWeek, toDayKey, weekdayOf } from "../../domain/dates";
import { isScheduledOn, timesPerDayOf } from "../../domain/lens";
import {
  buildCompletionIndex,
  countOf,
  defaultTarget,
  isTargetDay,
  type CompletionIndex,
} from "../../domain/metrics";

export { buildCompletionIndex };

// Resumen semanal: SIEMPRE sobre la última semana CERRADA (lunes a domingo
// anterior a hoy). El modal se dispara el lunes siguiente, así que "esta
// semana" del resumen ya terminó — no hay días futuros que inflen el total.

/** Lunes de la última semana cerrada (la anterior a la actual). */
export function lastClosedWeekStart(today: Date = new Date()): Date {
  return addDays(startOfWeek(today), -7);
}

export interface DayLevel {
  day: string; // "YYYY-MM-DD"
  weekday: Weekday;
  done: number;
  total: number;
  /** 0 si total===0: día "Libre" (nada programado), no una falla. */
  ratio: number;
  level: 0 | 1 | 2 | 3;
}

function levelOf(ratio: number, total: number): 0 | 1 | 2 | 3 {
  if (total === 0) return 0;
  if (ratio >= 1) return 3;
  if (ratio >= 0.5) return 2;
  if (ratio > 0) return 1;
  return 0;
}

// Serie de 7 días (lunes→domingo) de cumplimiento agregado sobre un set de
// items dado (todos los activos para Rutinas, o solo hábitos para Hábitos).
// "Programado" usa isScheduledOn (el mismo lente que usa la pantalla de
// Rutinas), no el target de hábito: es coherente con lo que el usuario vio
// en pantalla esa semana, sea o no un hábito seguido.
function dailySeries(weekStart: Date, items: Item[], index: CompletionIndex): DayLevel[] {
  const days: DayLevel[] = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(weekStart, i);
    const key = toDayKey(d);
    const wd = weekdayOf(d);
    const scheduled = items.filter((it) => isScheduledOn(it, wd));
    let done = 0;
    for (const it of scheduled) {
      if (countOf(index, it.id, key) >= timesPerDayOf(it)) done++;
    }
    const total = scheduled.length;
    const ratio = total === 0 ? 0 : done / total;
    days.push({ day: key, weekday: wd, done, total, ratio, level: levelOf(ratio, total) });
  }
  return days;
}

export interface RutinasSummary {
  done: number;
  total: number;
  ratio: number;
  heat: DayLevel[];
  /** Días consecutivos con el 100% de lo programado cumplido. Los días "Libre"
   *  (nada programado) ni cortan ni suman la racha: quedan afuera del conteo. */
  rachaMasLarga: number;
  diaMasProductivo: { weekday: Weekday; ratio: number } | null;
}

export function summarizeRutinas(
  items: Item[],
  index: CompletionIndex,
  weekStart: Date,
): RutinasSummary {
  const heat = dailySeries(weekStart, items, index);
  const done = heat.reduce((a, d) => a + d.done, 0);
  const total = heat.reduce((a, d) => a + d.total, 0);

  let run = 0;
  let racha = 0;
  for (const d of heat) {
    if (d.total === 0) continue;
    if (d.ratio >= 1) {
      run++;
      racha = Math.max(racha, run);
    } else {
      run = 0;
    }
  }

  let diaMasProductivo: RutinasSummary["diaMasProductivo"] = null;
  for (const d of heat) {
    if (d.total === 0) continue;
    if (!diaMasProductivo || d.ratio > diaMasProductivo.ratio) {
      diaMasProductivo = { weekday: d.weekday, ratio: d.ratio };
    }
  }

  return {
    done,
    total,
    ratio: total === 0 ? 0 : done / total,
    heat,
    rachaMasLarga: racha,
    diaMasProductivo,
  };
}

export interface HabitHighlight {
  item: Item;
  done: number;
  total: number;
}

export interface HabitosSummary {
  done: number;
  total: number;
  ratio: number;
  heat: DayLevel[];
  mejorRacha: HabitHighlight | null;
  costoMas: HabitHighlight | null;
}

// Cumplimiento semanal de UN hábito, respetando su propio target (no siempre
// es "de 7"): daily/specific_days cuentan días objetivo; days_per_week compara
// contra la meta semanal (mismo criterio que bestWeeklyStreak en domain/metrics).
function habitWeek(h: Item, index: CompletionIndex, weekStart: Date): HabitHighlight {
  const target = defaultTarget(h);
  if (target.type === "days_per_week") {
    const goal = target.count ?? 1;
    let hit = 0;
    for (let i = 0; i < 7; i++) {
      const key = toDayKey(addDays(weekStart, i));
      if (countOf(index, h.id, key) >= timesPerDayOf(h)) hit++;
    }
    return { item: h, done: Math.min(hit, goal), total: goal };
  }
  let done = 0;
  let total = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(weekStart, i);
    if (!isTargetDay(target, weekdayOf(d))) continue;
    total++;
    if (countOf(index, h.id, toDayKey(d)) >= timesPerDayOf(h)) done++;
  }
  return { item: h, done, total };
}

export function summarizeHabitos(
  habits: Item[],
  index: CompletionIndex,
  weekStart: Date,
): HabitosSummary {
  const heat = dailySeries(weekStart, habits, index);
  const done = heat.reduce((a, d) => a + d.done, 0);
  const total = heat.reduce((a, d) => a + d.total, 0);

  const perHabit = habits.map((h) => habitWeek(h, index, weekStart));

  // Piso: el hábito tiene que haber existido TODA la semana resumida y haber
  // tenido al menos un día objetivo esa semana — si no, compararlo no es justo
  // (p.ej. uno creado a mitad de semana, o un "specific_days" sin caer ningún
  // día target esa semana).
  const eligible = perHabit.filter((h) => {
    const created = new Date(h.item.createdAt);
    return created <= weekStart && h.total > 0;
  });

  let mejorRacha: HabitHighlight | null = null;
  for (const h of eligible) {
    const ratio = h.done / h.total;
    const bestRatio = mejorRacha ? mejorRacha.done / mejorRacha.total : -1;
    if (ratio > bestRatio || (ratio === bestRatio && h.done > (mejorRacha?.done ?? -1))) {
      mejorRacha = h;
    }
  }

  // "Costó más" solo tiene sentido con un segundo hábito distinto para
  // comparar; con uno solo elegible, se omite la fila en vez de repetir el
  // mismo hábito en las dos líneas.
  let costoMas: HabitHighlight | null = null;
  if (eligible.length >= 2) {
    for (const h of eligible) {
      if (h.item.id === mejorRacha?.item.id) continue;
      const ratio = h.done / h.total;
      const worstRatio = costoMas ? costoMas.done / costoMas.total : Infinity;
      if (ratio < worstRatio) costoMas = h;
    }
  }

  return { done, total, ratio: total === 0 ? 0 : done / total, heat, mejorRacha, costoMas };
}

export interface ComparisonSummary {
  /** 7 ratios 0..1, lunes→domingo. */
  thisWeek: number[];
  lastWeek: number[];
  /** null si la semana anterior no tiene base para comparar (nada programado). */
  pctDelta: number | null;
}

// Compara la semana resumida contra la anterior a ELLA (dos semanas atrás de
// hoy), sobre el total de items activos (mismo universo que Rutinas): es la
// vista de "evolución" del panel Mejora, no acotada a hábitos.
export function summarizeComparison(
  items: Item[],
  index: CompletionIndex,
  weekStart: Date,
): ComparisonSummary {
  const cur = dailySeries(weekStart, items, index);
  const prev = dailySeries(addDays(weekStart, -7), items, index);

  const curDone = cur.reduce((a, d) => a + d.done, 0);
  const curTotal = cur.reduce((a, d) => a + d.total, 0);
  const prevDone = prev.reduce((a, d) => a + d.done, 0);
  const prevTotal = prev.reduce((a, d) => a + d.total, 0);

  const curRatio = curTotal === 0 ? 0 : curDone / curTotal;
  const prevRatio = prevTotal === 0 ? 0 : prevDone / prevTotal;

  return {
    thisWeek: cur.map((d) => d.ratio),
    lastWeek: prev.map((d) => d.ratio),
    pctDelta: prevTotal === 0 || prevRatio === 0 ? null : Math.round(((curRatio - prevRatio) / prevRatio) * 100),
  };
}
