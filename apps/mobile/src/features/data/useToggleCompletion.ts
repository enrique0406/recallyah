import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DataSnapshot } from "@recallyah/schemas";
import { SNAPSHOT_KEY, toggleCompletion } from "../habits/api";
import { scheduleSnapshotRefresh } from "./refresh";
import { todayKey } from "../../domain/dates";

// Toggle de completado con optimistic update sobre el cache del snapshot.
// Compartido por Hábitos y Rutinas. Devuelve `toggle(itemId)`.
export function useToggleCompletion(): (itemId: string) => void {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: (itemId: string) => toggleCompletion(itemId),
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
              { id: `optimistic-${itemId}-${tKey}`, itemId, day: tKey, count: 1 },
            ];
        return { ...curr, completions };
      });
      return { previous };
    },
    onError: (_err, _itemId, context) => {
      if (context?.previous) qc.setQueryData(SNAPSHOT_KEY, context.previous);
    },
    // Reconciliación diferida (no un GET /data por cada palomeo).
    onSettled: () => {
      scheduleSnapshotRefresh(qc);
    },
  });
  return (itemId: string) => mutation.mutate(itemId);
}
