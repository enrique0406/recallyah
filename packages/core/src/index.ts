import type { Item } from "@recallyah/schemas";

export * from "./legal";

/**
 * Lógica de dominio (streaks + evolución del gecko) — esqueleto.
 * La racha real se derivará de las completions en una tarea posterior; por
 * ahora esto sólo prueba el cableado entre paquetes del workspace usando el
 * tipo Item real.
 */
export function isHabitItem(item: Pick<Item, "isHabit">): boolean {
  return item.isHabit;
}
