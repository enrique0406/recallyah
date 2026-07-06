import type { Weekday } from "@recallyah/schemas";

// Utilidades de fecha en hora LOCAL. DayKey = "YYYY-MM-DD". Portadas de
// frontend/src/domain/dates.ts (+ dateFormatters.ts). Mismos resultados que el
// web y el backend.

export function toDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayKey(): string {
  return toDayKey(new Date());
}

export function dayKeyToDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function weekdayOf(d: Date): Weekday {
  return d.getDay() as Weekday;
}

// Lunes como inicio de semana.
export function startOfWeek(d: Date): Date {
  const r = new Date(d);
  const wd = r.getDay();
  const diff = wd === 0 ? -6 : 1 - wd;
  r.setDate(r.getDate() + diff);
  r.setHours(0, 0, 0, 0);
  return r;
}

// "06:30" -> "6:30" (quita el cero inicial de la hora).
export function fmtTime(t: string): string {
  return t.replace(/^0(\d)/, "$1");
}

// Rango horario: "6:30–7:30", "6:30" si no hay fin, o "".
export function timeRange(start?: string, end?: string): string {
  if (!start) return "";
  return end ? `${fmtTime(start)}–${fmtTime(end)}` : fmtTime(start);
}

// Etiquetas de días de la semana (0 = domingo).
export const WEEKDAY_LABELS: Record<Weekday, string> = {
  0: "D",
  1: "L",
  2: "M",
  3: "M",
  4: "J",
  5: "V",
  6: "S",
};

// Orden de la UI: L M M J V S D.
export const WEEKDAY_ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export const WEEKDAY_LONG: Record<Weekday, string> = {
  0: "Domingo",
  1: "Lunes",
  2: "Martes",
  3: "Miércoles",
  4: "Jueves",
  5: "Viernes",
  6: "Sábado",
};

// Fecha de hoy en largo: "viernes, 6 de junio".
export function formatToday(date: Date = new Date()): string {
  return date.toLocaleDateString("es-CR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

// Días de recurrencia legibles: [1,3] -> "lun y mié".
export function recurrenceLabel(days: Weekday[]): string {
  const short = WEEKDAY_ORDER.filter((d) => days.includes(d)).map((d) =>
    WEEKDAY_LONG[d].slice(0, 3).toLowerCase(),
  );
  if (short.length <= 1) return short.join("");
  return `${short.slice(0, -1).join(", ")} y ${short[short.length - 1]}`;
}
