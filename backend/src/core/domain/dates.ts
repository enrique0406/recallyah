import type { DayKey, Weekday } from './types';

// Utilidades de fecha en hora LOCAL del servidor. DayKey = "YYYY-MM-DD".
// Espejo de src/domain/dates.ts del frontend (para portar las métricas tal cual).

export function toDayKey(d: Date): DayKey {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayKey(): DayKey {
  return toDayKey(new Date());
}

export function dayKeyToDate(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number);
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
  const wd = r.getDay(); // 0=dom
  const diff = wd === 0 ? -6 : 1 - wd;
  r.setDate(r.getDate() + diff);
  r.setHours(0, 0, 0, 0);
  return r;
}
