import type { Habit } from "@recallyah/schemas";

/**
 * Lógica de dominio (streaks + evolución del gecko) — esqueleto.
 * La implementación real es una tarea posterior; esto sólo prueba el
 * cableado entre paquetes del workspace.
 */
export function isActiveStreak(habit: Pick<Habit, "streak">): boolean {
  return habit.streak > 0;
}
