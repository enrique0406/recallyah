import type { Item } from './types';

// Franja del día según la hora de inicio. Sin hora = "sinhora" (va al final).
export type Daypart = 'manana' | 'tarde' | 'noche' | 'sinhora';

// `labelKey` es la clave de traducción del nombre de la franja (igual que la app).
export const DAYPARTS: { key: Daypart; labelKey: string }[] = [
  { key: 'manana', labelKey: 'tabs.dayparts.manana' },
  { key: 'tarde', labelKey: 'tabs.dayparts.tarde' },
  { key: 'noche', labelKey: 'tabs.dayparts.noche' },
  { key: 'sinhora', labelKey: 'tabs.dayparts.sinhora' },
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
export function groupByDaypart<T extends Item>(
  items: T[],
): { key: Daypart; labelKey: string; items: T[] }[] {
  return DAYPARTS.map((d) => ({
    key: d.key,
    labelKey: d.labelKey,
    items: items.filter((it) => daypartOf(it) === d.key),
  })).filter((g) => g.items.length > 0);
}
