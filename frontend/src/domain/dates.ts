import type { DayKey, Weekday } from './types';

// Utilidades de fecha en hora LOCAL. DayKey = "YYYY-MM-DD".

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

// "06:30" -> "6:30" (quita el cero inicial de la hora para mostrar).
export function fmtTime(t: string): string {
  return t.replace(/^0(\d)/, '$1');
}

// Rango horario para mostrar: "6:30–7:30", "6:30" si no hay fin, o "".
export function timeRange(start?: string, end?: string): string {
  if (!start) return '';
  return end ? `${fmtTime(start)}–${fmtTime(end)}` : fmtTime(start);
}

// Lunes como inicio de semana para los cálculos por semana.
export function startOfWeek(d: Date): Date {
  const r = new Date(d);
  const wd = r.getDay(); // 0=dom
  const diff = wd === 0 ? -6 : 1 - wd; // retroceder hasta lunes
  r.setDate(r.getDate() + diff);
  r.setHours(0, 0, 0, 0);
  return r;
}

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  0: 'D',
  1: 'L',
  2: 'M',
  3: 'M',
  4: 'J',
  5: 'V',
  6: 'S',
};

// Orden de pills de días en la UI: L M M J V S D
export const WEEKDAY_ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export const WEEKDAY_LONG: Record<Weekday, string> = {
  0: 'Domingo',
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
};
