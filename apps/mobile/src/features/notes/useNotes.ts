import { useQuery } from "@tanstack/react-query";
import type { Note, Tag } from "@recallyah/schemas";
import { fetchSnapshot, SNAPSHOT_KEY } from "../habits/api";

// Notas desde el snapshot (misma query que rutinas/hábitos/pet). Devolvemos
// también los tags del store para colorear las etiquetas con su color real.
export function useNotes() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: SNAPSHOT_KEY,
    queryFn: fetchSnapshot,
  });
  const notes: Note[] = data?.notes ?? [];
  const tags: Tag[] = data?.tags ?? [];
  return { notes, tags, isLoading, isError, refetch };
}
