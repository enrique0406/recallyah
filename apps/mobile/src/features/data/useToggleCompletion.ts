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
      // Si había un refetch de /data EN VUELO (p. ej. el que dispara crear/editar
      // un tag para traer su color recién asignado), cancelQueries lo descarta:
      // su respuesta llega igual pero react-query la ignora. El setQueryData de
      // abajo arma el snapshot desde `curr`, que en ese caso vuelve a ser la
      // versión ANTERIOR a esa creación — el tag nuevo "desaparece" del cache
      // hasta la próxima reconciliación. Se recuerda si esto pasó para saltar el
      // debounce normal de 4s en onSettled y resincronizar ya.
      const wasFetching = qc.getQueryState(SNAPSHOT_KEY)?.fetchStatus === "fetching";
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
      return { previous, wasFetching };
    },
    onError: (_err, _itemId, context) => {
      if (context?.previous) qc.setQueryData(SNAPSHOT_KEY, context.previous);
    },
    // Reconciliación diferida (no un GET /data por cada palomeo) — salvo que se
    // haya descartado un refetch en vuelo, en cuyo caso conviene resincronizar
    // de inmediato en vez de esperar el debounce.
    onSettled: (_data, _err, _itemId, context) => {
      if (context?.wasFetching) void qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });
      else scheduleSnapshotRefresh(qc);
    },
  });
  return (itemId: string) => mutation.mutate(itemId);
}
