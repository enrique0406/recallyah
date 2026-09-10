import type { Item, Weekday } from "@recallyah/schemas";
import i18n from "../i18n/config";

// Lentes de Rutinas, portadas de frontend/src/domain/lens.ts. El "tipo" de
// rutina EMERGE de time/days (no es un campo editable).

// Lente derivada de un item (para el lens-badge).
export type Lens = "libre" | "horario" | "semanal" | "agenda";
// Filtro de la barra de lentes de Rutinas.
export type RoutineFilter = "hoy" | "semana" | "horario" | "libre";

export function lensOf(item: Item): Lens {
  const hasTime = !!item.startTime;
  const hasDays = !!item.days && item.days.length > 0;
  if (hasTime && hasDays) return "agenda";
  if (hasTime) return "horario";
  if (hasDays) return "semanal";
  return "libre";
}

export function lensLabel(lens: Lens): string {
  return i18n.t(`routines.lens.${lens}`);
}

// Etiqueta viva del sheet de crear: describe cómo se va a guardar.
export function liveLabel(hasTime: boolean, hasDays: boolean, isHabit: boolean): string {
  const baseKey = hasTime && hasDays
    ? "routines.liveLabel.horaYDias"
    : hasTime
      ? "routines.liveLabel.hora"
      : hasDays
        ? "routines.liveLabel.dias"
        : "routines.liveLabel.suelto";
  const base = i18n.t(baseKey);
  return isHabit ? i18n.t("routines.liveLabel.comoHabito", { base }) : base;
}

// Orden por hora de inicio (sin hora al final, '99:99'); desempata por order.
export function byTime(a: Item, b: Item): number {
  const ta = a.startTime ?? "99:99";
  const tb = b.startTime ?? "99:99";
  if (ta !== tb) return ta < tb ? -1 : 1;
  return a.order - b.order;
}

// ¿El item está programado para este día? Sin days = todos los días.
export function isScheduledOn(item: Item, weekday: Weekday): boolean {
  if (!item.days || item.days.length === 0) return true;
  return item.days.includes(weekday);
}

// Veces por día del hábito ({ type:'daily', count:N }); default 1.
export function timesPerDayOf(item: Item): number {
  const t = item.target;
  if (t && t.type === "daily" && t.count && t.count > 1) return t.count;
  return 1;
}

/** Minutos por repetición. Undefined = sin cronómetro. */
export function repDurationMinOf(item: Item): number | undefined {
  return item.repDurationMin && item.repDurationMin > 0 ? item.repDurationMin : undefined;
}
