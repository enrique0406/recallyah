import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Completion, DataSnapshot, Item } from "@recallyah/schemas";
import { fetchSnapshot, SNAPSHOT_KEY, toggleCompletion } from "./api";
import { todayKey } from "./dates";

export interface HabitView {
  item: Item;
  done: boolean;
  streak: number;
}

interface UseHabits {
  habits: Item[];
  completions: Completion[];
  tags: DataSnapshot["tags"];
  doneToday: Set<string>;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  toggle: (itemId: string) => void;
  isToggling: boolean;
}

export function useHabits(): UseHabits {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: SNAPSHOT_KEY,
    queryFn: fetchSnapshot,
  });

  const snapshot = query.data;

  // Solo hábitos activos, en el orden del usuario.
  const habits = useMemo(
    () =>
      (snapshot?.items ?? [])
        .filter((it) => it.isHabit && !it.archived)
        .sort((a, b) => a.order - b.order),
    [snapshot?.items],
  );

  const completions = snapshot?.completions ?? [];

  // Set de itemIds con completion HOY (para el estado del check).
  const doneToday = useMemo(() => {
    const tKey = todayKey();
    return new Set(completions.filter((c) => c.day === tKey).map((c) => c.itemId));
  }, [completions]);

  const mutation = useMutation({
    mutationFn: (itemId: string) => toggleCompletion(itemId),
    // Optimistic update sobre el cache del snapshot: flip inmediato del check.
    onMutate: async (itemId: string) => {
      await qc.cancelQueries({ queryKey: SNAPSHOT_KEY });
      const previous = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
      const tKey = todayKey();

      qc.setQueryData<DataSnapshot>(SNAPSHOT_KEY, (curr) => {
        if (!curr) return curr;
        const isDone = curr.completions.some(
          (c) => c.itemId === itemId && c.day === tKey,
        );
        const completions = isDone
          ? curr.completions.filter((c) => !(c.itemId === itemId && c.day === tKey))
          : [
              ...curr.completions,
              // Completion sintética: id temporal hasta que el refetch traiga la real.
              { id: `optimistic-${itemId}-${tKey}`, itemId, day: tKey, count: 1 },
            ];
        return { ...curr, completions };
      });

      return { previous };
    },
    onError: (_err, _itemId, context) => {
      // Rollback al estado previo si el toggle falló.
      if (context?.previous) qc.setQueryData(SNAPSHOT_KEY, context.previous);
    },
    onSettled: () => {
      // Reconciliar con el server (trae la completion real / confirma el borrado).
      qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });
    },
  });

  return {
    habits,
    completions,
    tags: snapshot?.tags ?? [],
    doneToday,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => void query.refetch(),
    toggle: (itemId: string) => mutation.mutate(itemId),
    isToggling: mutation.isPending,
  };
}
