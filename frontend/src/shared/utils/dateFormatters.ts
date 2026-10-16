import type { Weekday } from '@/domain/types';
import { WEEKDAY_ORDER } from '@/domain/dates';
import i18n, { intlLocale } from '@/i18n/appI18n';

// Formato largo de la fecha de hoy: "viernes, 6 de junio", en el idioma activo.
// (Antes estaba duplicado en HabitsScreen y RoutinesScreen.)
export function formatToday(date: Date = new Date()): string {
  return date.toLocaleDateString(intlLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

// Fecha de la línea de Rutinas: "miércoles 7 de octubre" (sin la coma de
// formatToday). Igual que formatDayLine del móvil: cada parte con Intl para que
// el orden y las mayúsculas sean los del idioma.
export function formatDayLine(date: Date = new Date()): string {
  const loc = intlLocale();
  const weekday = date.toLocaleDateString(loc, { weekday: 'long' });
  const dayMonth = date.toLocaleDateString(loc, { day: 'numeric', month: 'long' });
  return `${weekday} ${dayMonth}`;
}

// Letra de un día de la semana (L M M J V S D en español), en el idioma activo.
export function weekdayShort(d: Weekday): string {
  return i18n.t(`tabs.calendario.diasCorto.${d}`);
}

// Nombre de un día de la semana ("Lunes"…), en el idioma activo.
export function weekdayLong(d: Weekday): string {
  return i18n.t(`tabs.calendario.diasLargo.${d}`);
}

// Días de recurrencia legibles: [1,3] -> "lun y mié"; [1,2,3] -> "lun, mar y mié".
export function recurrenceLabel(days: Weekday[]): string {
  const short = WEEKDAY_ORDER.filter((d) => days.includes(d)).map((d) =>
    weekdayLong(d).slice(0, 3).toLowerCase(),
  );
  if (short.length <= 1) return short.join('');
  return i18n.t('tabs.calendario.recurrenciaY', {
    lista: short.slice(0, -1).join(', '),
    ultimo: short[short.length - 1],
  });
}
