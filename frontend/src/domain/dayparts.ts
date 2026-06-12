import type { Item } from './types';

// Franja del día según la hora de inicio. Sin hora = "sinhora" (va al final).
export type Daypart = 'manana' | 'tarde' | 'noche' | 'sinhora';

export const DAYPARTS: { key: Daypart; label: string }[] = [
  { key: 'manana', label: 'Mañana' },
  { key: 'tarde', label: 'Tarde' },
  { key: 'noche', label: 'Noche' },
  { key: 'sinhora', label: 'Sin hora' },
];

export function daypartOf(item: Item): Daypart {
  if (!item.startTime) return 'sinhora';
  const h = parseInt(item.startTime.slice(0, 2), 10);
  if (h < 12) return 'manana';
  if (h < 19) return 'tarde';
  return 'noche';
}

// Agrupa items ya ordenados en Mañana / Tarde / Noche / Sin hora (en ese orden,
// los sin hora al final). Devuelve solo las franjas con items.
export function groupByDaypart<T extends Item>(items: T[]): { label: string; items: T[] }[] {
  return DAYPARTS.map((d) => ({
    label: d.label,
    items: items.filter((it) => daypartOf(it) === d.key),
  })).filter((g) => g.items.length > 0);
}
