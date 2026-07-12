import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DataSnapshot } from "@recallyah/schemas";
import { SNAPSHOT_KEY, toggleCompletion } from "./api";
import { scheduleSnapshotRefresh } from "../data/refresh";

// Toggle de completion de un día ARBITRARIO (no solo hoy), para corregir el
// pasado desde el heatmap del detalle. Optimistic sobre el snapshot; el toggle
// del server crea/borra el registro del (item, día) y luego se reconcilia.
export function useToggleDay(): (itemId: string, day: string) => void {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ itemId, day }: { itemId: string; day: string }) =>
      toggleCompletion(itemId, day),
    onMutate: async ({ itemId, day }) => {
      await qc.cancelQueries({ queryKey: SNAPSHOT_KEY });
      const previous = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
      qc.setQueryData<DataSnapshot>(SNAPSHOT_KEY, (curr) => {
        if (!curr) return curr;
        const isDone = curr.completions.some(
          (c) => c.itemId === itemId && c.day === day,
        );
        const completions = isDone
          ? curr.completions.filter((c) => !(c.itemId === itemId && c.day === day))
          : [
              ...curr.completions,
              { id: `optimistic-${itemId}-${day}`, itemId, day, count: 1 },
            ];
        return { ...curr, completions };
      });
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) qc.setQueryData(SNAPSHOT_KEY, context.previous);
    },
    // Reconciliación diferida: corregir 10 días del heatmap seguidos no debe
    // disparar 10 GET /data.
    onSettled: () => {
      scheduleSnapshotRefresh(qc);
    },
  });
  return (itemId: string, day: string) => mutation.mutate({ itemId, day });
}
