import type { Completion, HabitTarget, Item, Weekday } from "@recallyah/schemas";
import { timesPerDayOf } from "../../domain/lens";
import { addDays, startOfWeek, toDayKey, weekdayOf } from "./dates";

// Racha actual de un hábito, portada de frontend/src/domain/metrics.ts:
// días consecutivos *que el target exigía* con el hábito COMPLETO, contando hacia
// atrás desde hoy (o desde ayer si hoy todavía no toca / no se hizo).
//
// "Completo" = `count >= veces por día`. El puerto original guardaba solo los DÍAS
// con marca y perdía el `count`, así que un hábito de 9 vasos de agua sumaba racha
// con un solo vaso. El web nunca tuvo ese error (usa completedDaysOf); esta copia
// sí. Mismo bug que ya se había arreglado en el motor de notificaciones.

const MAX_LOOKBACK_DAYS = 400;

// Veces hechas por día, para un item dado.
function countsOf(itemId: string, completions: Completion[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of completions) if (c.itemId === itemId) m.set(c.day, c.count ?? 1);
  return m;
}

// ÍNDICE itemId → (día → veces hechas). Antes cada currentStreak() recorría las
// ~950 completions para armarse SU set; en la lista de Hábitos eso era un escaneo
// completo POR FILA Y POR RENDER. Ahora se arma uno solo por snapshot.
export type DaysByItem = ReadonlyMap<string, ReadonlyMap<string, number>>;

export function buildDaysByItem(completions: Completion[]): DaysByItem {
  const m = new Map<string, Map<string, number>>();
  for (const c of completions) {
    let byDay = m.get(c.itemId);
    if (!byDay) m.set(c.itemId, (byDay = new Map()));
    byDay.set(c.day, c.count ?? 1);
  }
  return m;
}

const EMPTY_DAYS: ReadonlyMap<string, number> = new Map();

/** Racha actual leyendo del índice (O(días revisados), sin escanear completions). */
export function currentStreakFrom(item: Item, byItem: DaysByItem): number {
  return streakOf(item, byItem.get(item.id) ?? EMPTY_DAYS);
}

function defaultTarget(item: Item): HabitTarget {
  return item.target ?? { type: "daily" };
}

// ¿Este día cuenta como "día que el target exigía"?
function isTargetDay(target: HabitTarget, weekday: Weekday): boolean {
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

/** Racha actual desde el array crudo (fuera de listas: detalle, etc.). */
export function currentStreak(item: Item, completions: Completion[]): number {
  return streakOf(item, countsOf(item.id, completions));
}

function streakOf(item: Item, counts: ReadonlyMap<string, number>): number {
  const target = defaultTarget(item);
  const perDay = timesPerDayOf(item);
  // El día cuenta solo si se llegó al objetivo del día (9 de 9 vasos, no 1 de 9).
  const done = (d: Date) => (counts.get(toDayKey(d)) ?? 0) >= perDay;

  if (target.type === "days_per_week") {
    return weeklyStreak(target.count ?? 1, counts, perDay);
  }

  let streak = 0;
  let cursor = new Date();

  // Si hoy es día target y aún no se hizo, no rompe: empezamos desde ayer.
  if (isTargetDay(target, weekdayOf(cursor)) && !done(cursor)) {
    cursor = addDays(cursor, -1);
  }

  for (let i = 0; i < MAX_LOOKBACK_DAYS; i++) {
    const wd = weekdayOf(cursor);
    if (isTargetDay(target, wd)) {
      if (done(cursor)) streak++;
      else break;
    }
    cursor = addDays(cursor, -1);
  }
  return streak;
}

// Racha en semanas para days_per_week: semanas consecutivas (hacia atrás) que
// alcanzaron el conteo. La semana en curso no rompe si aún no llega.
function weeklyStreak(
  count: number,
  counts: ReadonlyMap<string, number>,
  perDay: number,
): number {
  let streak = 0;
  let weekStart = startOfWeek(new Date());

  if (completedDaysInWeek(weekStart, counts, perDay) < count) {
    weekStart = addDays(weekStart, -7);
  }

  for (let i = 0; i < 80; i++) {
    if (completedDaysInWeek(weekStart, counts, perDay) >= count) streak++;
    else break;
    weekStart = addDays(weekStart, -7);
  }
  return streak;
}

// Días COMPLETOS de la semana (no días con una marca suelta).
function completedDaysInWeek(
  weekStart: Date,
  counts: ReadonlyMap<string, number>,
  perDay: number,
): number {
  let n = 0;
  for (let i = 0; i < 7; i++) {
    if ((counts.get(toDayKey(addDays(weekStart, i))) ?? 0) >= perDay) n++;
  }
  return n;
}
