import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Completion, DataSnapshot, Item } from "@recallyah/schemas";
import { fetchSnapshot, SNAPSHOT_KEY } from "./api";
import { buildDaysByItem, type DaysByItem } from "./streak";
import { buildCompletionIndex, type CompletionIndex } from "../../domain/metrics";
import { todayKey } from "./dates";

export interface HabitView {
  item: Item;
  done: boolean;
  streak: number;
}

interface UseHabits {
  habits: Item[];
  completions: Completion[];
  /** "itemId|day" → veces hechas. Lectura O(1) por card (ver domain/metrics). */
  index: CompletionIndex;
  /** itemId → días completados. Para las rachas, sin re-escanear completions. */
  daysByItem: DaysByItem;
  tags: DataSnapshot["tags"];
  doneToday: Set<string>;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

// Array vacío ESTABLE: `?? []` devolvía uno nuevo en cada render mientras cargaba,
// rompiendo los memos de todos los consumidores.
const NO_COMPLETIONS: Completion[] = [];

// NOTA: acá vivía una SEGUNDA mutación de toggle, copia de useToggleCompletion.
// Nadie la usaba (habitos.tsx usa la de features/data) — borrada.
export function useHabits(): UseHabits {
  const query = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const snapshot = query.data;

  // Solo hábitos activos, en el orden del usuario.
  const habits = useMemo(
    () =>
      (snapshot?.items ?? [])
        .filter((it) => it.isHabit && !it.archived)
        .sort((a, b) => a.order - b.order),
    [snapshot?.items],
  );

  const completions = snapshot?.completions ?? NO_COMPLETIONS;

  // Los dos índices se arman UNA vez por snapshot y se pasan a las filas. Antes
  // cada fila recorría las ~950 completions para su conteo, su heatmap y su racha,
  // y lo hacía en CADA render.
  const index = useMemo(() => buildCompletionIndex(completions), [completions]);
  const daysByItem = useMemo(() => buildDaysByItem(completions), [completions]);

  // Set de itemIds con completion HOY (para el estado del check).
  const doneToday = useMemo(() => {
    const tKey = todayKey();
    return new Set(completions.filter((c) => c.day === tKey).map((c) => c.itemId));
  }, [completions]);

  return {
    habits,
    completions,
    index,
    daysByItem,
    tags: snapshot?.tags ?? [],
    doneToday,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => void query.refetch(),
  };
}
