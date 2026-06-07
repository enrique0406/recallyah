import type { Weekday } from '@/domain/types';
import { WEEKDAY_LONG, WEEKDAY_ORDER } from '@/domain/dates';

// Formato largo de la fecha de hoy: "viernes, 6 de junio".
// (Antes estaba duplicado en HabitsScreen y RoutinesScreen.)
export function formatToday(date: Date = new Date()): string {
  return date.toLocaleDateString('es-CR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

// Días de recurrencia legibles: [1,3] -> "lun y mié"; [1,2,3] -> "lun, mar y mié".
export function recurrenceLabel(days: Weekday[]): string {
  const short = WEEKDAY_ORDER.filter((d) => days.includes(d)).map((d) =>
    WEEKDAY_LONG[d].slice(0, 3).toLowerCase(),
  );
  if (short.length <= 1) return short.join('');
  return `${short.slice(0, -1).join(', ')} y ${short[short.length - 1]}`;
}
