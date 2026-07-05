import type { Weekday } from "@recallyah/schemas";

// Utilidades de fecha en hora LOCAL. DayKey = "YYYY-MM-DD".
// Portadas 1:1 de frontend/src/domain/dates.ts (misma semántica que la web y el
// backend: el día del cliente manda al togglear una completion).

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

// Lunes como inicio de semana para los cálculos por semana (days_per_week).
export function startOfWeek(d: Date): Date {
  const r = new Date(d);
  const wd = r.getDay(); // 0=dom
  const diff = wd === 0 ? -6 : 1 - wd; // retroceder hasta lunes
  r.setDate(r.getDate() + diff);
  r.setHours(0, 0, 0, 0);
  return r;
}
