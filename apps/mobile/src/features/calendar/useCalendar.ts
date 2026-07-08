import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Completion, Item, Note, Tag } from "@recallyah/schemas";
import { fetchSnapshot, SNAPSHOT_KEY } from "../habits/api";

interface UseCalendar {
  /** TODOS los items activos (incluidos los eventos con fecha fija). */
  items: Item[];
  completions: Completion[];
  tags: Tag[];
  notes: Note[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

// A diferencia de useRoutines (que excluye los eventos con `date`), el calendario
// necesita el universo completo: proyecta rutinas/hábitos por weekday y ancla los
// eventos a su fecha fija. Misma fuente (snapshot de react-query).
export function useCalendar(): UseCalendar {
  const query = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const snap = query.data;

  const items = useMemo(
    () => (snap?.items ?? []).filter((it) => !it.archived),
    [snap?.items],
  );

  return {
    items,
    completions: snap?.completions ?? [],
    tags: snap?.tags ?? [],
    notes: snap?.notes ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => void query.refetch(),
  };
}
