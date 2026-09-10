import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Completion, Item, Tag } from "@recallyah/schemas";
import { fetchSnapshot, SNAPSHOT_KEY } from "../habits/api";
import { useAuth } from "../../auth/AuthContext";
import { useToggleCompletion } from "../data/useToggleCompletion";
import { buildCompletionIndex, type CompletionIndex } from "../../domain/metrics";
import { todayKey } from "../../domain/dates";

interface UseRoutines {
  /** Items activos SIN fecha fija (lentes semana / horario / libre). */
  active: Item[];
  /** Activos con y sin `date` — la lente “hoy” proyecta eventos de calendario. */
  scheduled: Item[];
  completions: Completion[];
  /** "itemId|day" → veces hechas. Lectura O(1) por card (ver domain/metrics). */
  index: CompletionIndex;
  tags: Tag[];
  doneToday: Set<string>;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  toggle: (itemId: string) => void;
}

// Array vacío ESTABLE (`?? []` creaba uno nuevo por render → rompía los memos).
const NO_COMPLETIONS: Completion[] = [];

export function useRoutines(): UseRoutines {
  // La query NO sale hasta que hay sesión confirmada. En una instalación nueva la
  // ruta inicial es "/", así que esta pantalla monta detrás del splash ANTES de que
  // el redirect a /login ocurra: sin este gate, el GET /data salía sin Authorization
  // y el 401 le borraba el token al api-client (memoria + llavero).
  const { status } = useAuth();
  const query = useQuery({
    queryKey: SNAPSHOT_KEY,
    queryFn: fetchSnapshot,
    enabled: status === "authed",
  });
  const snap = query.data;

  // Activos = no archivados. `active` sigue siendo solo rutinas/hábitos (sin
  // `date`). `scheduled` incluye eventos de fecha fija para no perderlos al
  // ver un día en Rutinas.
  const scheduled = useMemo(
    () => (snap?.items ?? []).filter((it) => !it.archived),
    [snap?.items],
  );
  const active = useMemo(
    () => scheduled.filter((it) => !it.date),
    [scheduled],
  );

  const completions = snap?.completions ?? NO_COMPLETIONS;

  // Índice armado una sola vez por snapshot: las cards leen su conteo en O(1) en
  // vez de recorrer las ~950 completions cada una, en cada render.
  const index = useMemo(() => buildCompletionIndex(completions), [completions]);

  const doneToday = useMemo(() => {
    const tKey = todayKey();
    return new Set(completions.filter((c) => c.day === tKey).map((c) => c.itemId));
  }, [completions]);

  const toggle = useToggleCompletion();

  return {
    active,
    scheduled,
    completions,
    index,
    tags: snap?.tags ?? [],
    doneToday,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => void query.refetch(),
    toggle,
  };
}
