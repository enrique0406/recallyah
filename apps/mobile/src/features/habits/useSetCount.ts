import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DataSnapshot } from "@recallyah/schemas";
import { SNAPSHOT_KEY, setCompletionCount } from "./api";
import { scheduleSnapshotRefresh } from "../data/refresh";

interface Vars {
  itemId: string;
  day: string;
  count: number;
}

// Fija las veces hechas de un (item, día) con optimistic update sobre el
// snapshot. Base del contador multi-vez/día (HabitCounterSheet + useCompleteCheck).
export function useSetCount(): (itemId: string, day: string, count: number) => void {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ itemId, day, count }: Vars) =>
      setCompletionCount(itemId, day, count),
    onMutate: async ({ itemId, day, count }: Vars) => {
      // Ver el comentario equivalente en useToggleCompletion: cancelQueries acá
      // puede descartar un refetch en vuelo que traía un tag recién creado (con
      // su color). Si eso pasó, se salta el debounce y se resincroniza ya.
      const wasFetching = qc.getQueryState(SNAPSHOT_KEY)?.fetchStatus === "fetching";
      await qc.cancelQueries({ queryKey: SNAPSHOT_KEY });
      const previous = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
      const next = Math.max(0, Math.round(count));
      qc.setQueryData<DataSnapshot>(SNAPSHOT_KEY, (curr) => {
        if (!curr) return curr;
        const others = curr.completions.filter(
          (c) => !(c.itemId === itemId && c.day === day),
        );
        if (next <= 0) return { ...curr, completions: others };
        const existing = curr.completions.find(
          (c) => c.itemId === itemId && c.day === day,
        );
        const c = existing
          ? { ...existing, count: next }
          : { id: `optimistic-${itemId}-${day}`, itemId, day, count: next };
        return { ...curr, completions: [...others, c] };
      });
      return { previous, wasFetching };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) qc.setQueryData(SNAPSHOT_KEY, context.previous);
    },
    // El optimistic ya dejó el cache correcto: reconciliamos con el server recién
    // cuando el usuario deja de tocar (ver features/data/refresh.ts) — salvo que
    // se haya descartado un refetch en vuelo, que se resincroniza de inmediato.
    onSettled: (_data, _err, _vars, context) => {
      if (context?.wasFetching) void qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });
      else scheduleSnapshotRefresh(qc);
    },
  });
  return (itemId: string, day: string, count: number) =>
    mutation.mutate({ itemId, day, count });
}
