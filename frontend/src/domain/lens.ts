import type { Item, Lens, Weekday } from './types';
import i18n from '@/i18n/appI18n';

// El "tipo" de rutina EMERGE de time/days. No es un campo editable (§4).
//
//  time | days | lente
//  -----|------|------------------
//  no   | no   | Libre
//  sí   | no   | Horario
//  no   | sí   | Semanal
//  sí   | sí   | Agenda semanal
export function lensOf(item: Item): Lens {
  const hasTime = !!item.startTime;
  const hasDays = !!item.days && item.days.length > 0;
  if (hasTime && hasDays) return 'agenda';
  if (hasTime) return 'horario';
  if (hasDays) return 'semanal';
  return 'libre';
}

// Clave de traducción del nombre de cada lente.
export const LENS_LABEL_KEY: Record<Lens, string> = {
  libre: 'routines.lens.libre',
  horario: 'routines.lens.horario',
  semanal: 'routines.lens.semanal',
  agenda: 'routines.lens.agenda',
};

// Etiqueta viva del sheet de crear (§6.2): describe cómo se va a guardar.
export function liveLabel(hasTime: boolean, hasDays: boolean, isHabit: boolean): string {
  let base: string;
  if (hasTime && hasDays) base = i18n.t('routines.liveLabel.horaYDias');
  else if (hasTime) base = i18n.t('routines.liveLabel.hora');
  else if (hasDays) base = i18n.t('routines.liveLabel.dias');
  else base = i18n.t('routines.liveLabel.suelto');
  return isHabit ? i18n.t('routines.liveLabel.comoHabito', { base }) : base;
}

// Minutos del cronómetro por repetición, si tiene (igual que la app).
export function repDurationMinOf(item: Item): number | undefined {
  return item.repDurationMin && item.repDurationMin > 0 ? item.repDurationMin : undefined;
}

// Orden por hora de inicio (los items sin hora van al final, '99:99');
// desempata por el orden manual. Usado en Rutinas y Calendario.
export function byTime(a: Item, b: Item): number {
  const ta = a.startTime ?? '99:99';
  const tb = b.startTime ?? '99:99';
  if (ta !== tb) return ta < tb ? -1 : 1;
  return a.order - b.order;
}

// ¿El item está programado para este día de la semana?
// Sin days = aplica todos los días.
export function isScheduledOn(item: Item, weekday: Weekday): boolean {
  if (!item.days || item.days.length === 0) return true;
  return item.days.includes(weekday);
}

// Veces que hay que hacer el hábito por día. Se modela con el target diario:
// { type: 'daily', count: N }. Cualquier otra cosa = 1 vez/día.
export function timesPerDayOf(item: Item): number {
  const t = item.target;
  if (t && t.type === 'daily' && t.count && t.count > 1) return t.count;
  return 1;
}
