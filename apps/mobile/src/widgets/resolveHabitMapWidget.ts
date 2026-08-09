import * as SecureStore from "expo-secure-store";
import type { Completion, Item, Tag } from "@recallyah/schemas";
import { heatmap, type HeatCell } from "../domain/metrics";
import { colorOfItem } from "./itemColor";
import { hexToRgb } from "../features/habits/tags";
import { tagInk } from "../theme/theme";

export const HABIT_MAP_SPAN = 30;

const SELECTED_ITEM_KEY = "recallyah.widgetHabitMapItemId";

export type ResolvedHabitMapWidget =
  | { empty: true }
  | {
      empty: false;
      itemId: string;
      itemName: string;
      /** Color del tag (hex) — undefined si el hábito no tiene tag, MISMO
       * criterio que HabitRow (`tinted = !!firstHex`): sin tag, la tarjeta
       * no se tiñe, no cae a un naranja fijo. */
      tagColor?: string;
      /** Texto legible sobre `tagColor` — MISMO cálculo que HabitRow
       * (`tagInk(hexToRgb(firstHex))`, no tagCardInk), solo si hay tagColor. */
      tagInk?: string;
      /** Más antiguo -> hoy, longitud HABIT_MAP_SPAN. La última celda es HOY. */
      levels: readonly (0 | 1 | 2 | 3)[];
      /** Paralelo a `levels`: si ese día caía dentro del target del hábito
       * (Heatmap.tsx atenúa los que no) — así "hoy" no necesita un color
       * especial, es una celda más. */
      targets: readonly boolean[];
    };

/** Hábito elegido a mano en Ajustes -> "Qué hábito mostrar en el widget", o null si no hay elección (autoelige). */
export async function getSelectedHabitMapItemId(): Promise<string | null> {
  try {
    return (await SecureStore.getItemAsync(SELECTED_ITEM_KEY)) ?? null;
  } catch {
    return null;
  }
}

export async function setSelectedHabitMapItemId(itemId: string | null): Promise<void> {
  try {
    if (itemId) await SecureStore.setItemAsync(SELECTED_ITEM_KEY, itemId);
    else await SecureStore.deleteItemAsync(SELECTED_ITEM_KEY);
  } catch {
    // sin acceso al llavero: no rompe, la proxima resolucion vuelve a autoelegir
  }
}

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
  selectedItemId?: string | null,
): ResolvedHabitMapWidget {
  const habits = items.filter((it) => it.isHabit && !it.archived);
  if (habits.length === 0) return { empty: true };

  const selected = selectedItemId ? habits.find((it) => it.id === selectedItemId) : undefined;

  let featured: Item | undefined = selected;
  let featuredCells: HeatCell[] = [];
  let featuredDone = -1;

  if (selected) {
    featuredCells = heatmap(selected, completions as Completion[], HABIT_MAP_SPAN);
    featuredDone = featuredCells.reduce((n, c) => n + (c.done ? 1 : 0), 0);
  } else {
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
  }

  // featured siempre queda definido: habits.length > 0 garantiza al menos una
  // iteración con done >= 0 > featuredDone inicial (-1), o la selección directa.
  const item = featured as Item;
  const tagColor = colorOfItem(item, tags);
  return {
    empty: false,
    itemId: item.id,
    itemName: item.text,
    tagColor,
    tagInk: tagColor ? tagInk(hexToRgb(tagColor)) : undefined,
    levels: featuredCells.map((c) => c.level),
    targets: featuredCells.map((c) => c.isTarget),
  };
}
