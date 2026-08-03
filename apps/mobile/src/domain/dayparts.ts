import type { Item } from "@recallyah/schemas";
import i18n from "../i18n/config";

// Franja del día según la hora de inicio. Portado de frontend/src/domain/dayparts.ts.
export type Daypart = "manana" | "tarde" | "noche" | "sinhora";

export const DAYPARTS: { key: Daypart; labelKey: string }[] = [
  { key: "manana", labelKey: "tabs.dayparts.manana" },
  { key: "tarde", labelKey: "tabs.dayparts.tarde" },
  { key: "noche", labelKey: "tabs.dayparts.noche" },
  { key: "sinhora", labelKey: "tabs.dayparts.sinhora" },
];

export function daypartOf(item: Item): Daypart {
  if (!item.startTime) return "sinhora";
  const h = parseInt(item.startTime.slice(0, 2), 10);
  if (h < 12) return "manana";
  if (h < 19) return "tarde";
  return "noche";
}

// Agrupa items ya ordenados en Mañana/Tarde/Noche/Sin hora (sin hora al final);
// devuelve solo las franjas con items.
export function groupByDaypart<T extends Item>(items: T[]): { label: string; items: T[] }[] {
  return DAYPARTS.map((d) => ({
    label: i18n.t(d.labelKey),
    items: items.filter((it) => daypartOf(it) === d.key),
  })).filter((g) => g.items.length > 0);
}
