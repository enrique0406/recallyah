import { useQuery } from "@tanstack/react-query";
import type { Note } from "@recallyah/schemas";
import { fetchSnapshot, SNAPSHOT_KEY } from "../habits/api";

// Notas desde el snapshot (misma query que rutinas/hábitos/pet).
export function useNotes() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: SNAPSHOT_KEY,
    queryFn: fetchSnapshot,
  });
  const notes: Note[] = data?.notes ?? [];
  return { notes, isLoading, isError, refetch };
}
