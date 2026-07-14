import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Item } from "@recallyah/schemas";
import { fetchSnapshot, SNAPSHOT_KEY } from "../habits/api";

const NO_ITEMS: Item[] = [];

/**
 * Items NO archivados: hábitos, rutinas y eventos, incluyendo los CONGELADOS.
 *
 * Las pantallas normales filtran los congelados de otra forma; esta lista existe
 * para la selección del plan, donde justamente hay que ver los dos grupos juntos
 * (si escondiéramos los congelados, el usuario no podría reactivarlos).
 */
export function useSnapshotItems(): Item[] {
  const { data } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  return useMemo(
    () => (data?.items ?? NO_ITEMS).filter((i) => !i.archived).sort((a, b) => a.order - b.order),
    [data?.items],
  );
}

/** Cuántos items quedaron congelados por el plan (0 = nada que resolver). */
export function useFrozenCount(): number {
  const items = useSnapshotItems();
  return useMemo(() => items.filter((i) => i.frozen).length, [items]);
}
