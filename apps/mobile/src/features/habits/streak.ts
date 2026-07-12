import type { Completion, HabitTarget, Item, Weekday } from "@recallyah/schemas";
import { addDays, startOfWeek, toDayKey, weekdayOf } from "./dates";

// Racha actual de un hábito, portada de frontend/src/domain/metrics.ts:
// días consecutivos *que el target exigía* con Completion, contando hacia atrás
// desde hoy (o desde ayer si hoy todavía no toca / no se hizo).

const MAX_LOOKBACK_DAYS = 400;

// Set de DayKeys completados para un item dado.
export function completionDaysOf(itemId: string, completions: Completion[]): Set<string> {
  const s = new Set<string>();
  for (const c of completions) if (c.itemId === itemId) s.add(c.day);
  return s;
}

// ÍNDICE itemId → días completados. Antes cada currentStreak() recorría las ~950
// completions para armarse SU set; en la lista de Hábitos eso era un escaneo
// completo POR FILA Y POR RENDER. Ahora se arma uno solo por snapshot.
export type DaysByItem = ReadonlyMap<string, ReadonlySet<string>>;

export function buildDaysByItem(completions: Completion[]): DaysByItem {
  const m = new Map<string, Set<string>>();
  for (const c of completions) {
    let s = m.get(c.itemId);
    if (!s) m.set(c.itemId, (s = new Set()));
    s.add(c.day);
  }
  return m;
}

const EMPTY_DAYS: ReadonlySet<string> = new Set();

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
  return streakOf(item, completionDaysOf(item.id, completions));
}

function streakOf(item: Item, days: ReadonlySet<string>): number {
  const target = defaultTarget(item);
  if (target.type === "days_per_week") {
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

// Racha en semanas para days_per_week: semanas consecutivas (hacia atrás) que
// alcanzaron el conteo. La semana en curso no rompe si aún no llega.
function weeklyStreak(count: number, days: ReadonlySet<string>): number {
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

function completionsInWeek(weekStart: Date, days: ReadonlySet<string>): number {
  let n = 0;
  for (let i = 0; i < 7; i++) {
    if (days.has(toDayKey(addDays(weekStart, i)))) n++;
  }
  return n;
}
