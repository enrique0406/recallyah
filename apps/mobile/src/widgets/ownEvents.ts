import type { DataSnapshot } from "@recallyah/schemas";
import { fetchSnapshot } from "../features/habits/api";

// Los widgets muestran SOLO los eventos propios de la persona: las rutinas que le asigna su
// gimnasio (fromGym) no aparecen en la pantalla de inicio. Y la sección/tutorial de widgets
// aparece recién cuando hay al menos un evento propio.

/** El snapshot sin las rutinas del gimnasio (ni sus marcas del día). */
export function withoutGymItems(s: DataSnapshot): DataSnapshot {
  const gym = new Set(s.items.filter((i) => i.fromGym).map((i) => i.id));
  if (gym.size === 0) return s;
  return {
    ...s,
    items: s.items.filter((i) => !gym.has(i.id)),
    completions: s.completions.filter((c) => !gym.has(c.itemId)),
  };
}

/** ¿Tiene al menos un evento propio (no del gimnasio) activo? */
export function hasOwnEvents(s: DataSnapshot | undefined | null): boolean {
  return !!s?.items.some((i) => !i.fromGym && !i.archived);
}

/** El snapshot para los widgets: ya sin las rutinas del gimnasio. */
export async function fetchOwnSnapshot(): Promise<DataSnapshot> {
  return withoutGymItems(await fetchSnapshot());
}
