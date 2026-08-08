import type { Completion, Item, Tag } from "@recallyah/schemas";
import { heatmap, type HeatCell } from "../domain/metrics";
import { colorOfItem, WIDGET_FALLBACK_COLOR } from "./itemColor";

export const HABIT_MAP_SPAN = 30;

export type ResolvedHabitMapWidget =
  | { empty: true }
  | {
      empty: false;
      itemId: string;
      itemName: string;
      color: string;
      doneCount: number;
      total: number;
      /** Más antiguo -> hoy, longitud HABIT_MAP_SPAN. La última celda es HOY. */
      levels: readonly (0 | 1 | 2 | 3)[];
    };

// Sin pantalla de configuración de widget (ni expo-widgets ni
// react-native-android-widget la tienen armada en este repo — ver WIDGETS.md
// sección 11, "elegir CUÁL hábito implica una pantalla de configuración,
// pieza aparte"), el widget elige SOLO: el hábito activo con más días
// completados en los últimos HABIT_MAP_SPAN días (empate → el de menor
// `order`, o sea el más arriba en la lista del usuario). Da el heatmap más
// "interesante" sin pedirle nada al usuario.
export function resolveHabitMapWidget(
  items: readonly Item[],
  completions: readonly Completion[],
  tags: readonly Tag[],
): ResolvedHabitMapWidget {
  const habits = items.filter((it) => it.isHabit && !it.archived);
  if (habits.length === 0) return { empty: true };

  let featured: Item | undefined;
  let featuredCells: HeatCell[] = [];
  let featuredDone = -1;

  for (const item of habits) {
    const cells = heatmap(item, completions as Completion[], HABIT_MAP_SPAN);
    const done = cells.reduce((n, c) => n + (c.done ? 1 : 0), 0);
    if (
      done > featuredDone ||
      (done === featuredDone && featured !== undefined && item.order < featured.order)
    ) {
      featured = item;
      featuredCells = cells;
      featuredDone = done;
    }
  }

  // featured siempre queda definido: habits.length > 0 garantiza al menos una
  // iteración con done >= 0 > featuredDone inicial (-1).
  const item = featured as Item;
  return {
    empty: false,
    itemId: item.id,
    itemName: item.text,
    color: colorOfItem(item, tags) ?? WIDGET_FALLBACK_COLOR,
    doneCount: featuredDone,
    total: HABIT_MAP_SPAN,
    levels: featuredCells.map((c) => c.level),
  };
}
