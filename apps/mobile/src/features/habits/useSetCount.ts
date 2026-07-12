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
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) qc.setQueryData(SNAPSHOT_KEY, context.previous);
    },
    // El optimistic ya dejó el cache correcto: reconciliamos con el server recién
    // cuando el usuario deja de tocar (ver features/data/refresh.ts).
    onSettled: () => {
      scheduleSnapshotRefresh(qc);
    },
  });
  return (itemId: string, day: string, count: number) =>
    mutation.mutate({ itemId, day, count });
}
