import type { DataSnapshot } from "@recallyah/schemas";
import { api } from "../../lib/api";
import { todayKey } from "./dates";

// Capa de datos de Hábitos (local a mobile), sobre el api-client existente.

export const SNAPSHOT_KEY = ["snapshot"] as const;

// Lectura del estado completo del usuario (items, completions, tags, …).
export function fetchSnapshot(): Promise<DataSnapshot> {
  return api.getSnapshot();
}

// Toggle de completion de un item para un día (por defecto hoy, hora local del
// cliente). El backend responde { status, completion }, pero acá no lo usamos:
// el optimistic update refleja el cambio y luego se invalida el snapshot.
// Se usa el escape hatch tipado `api.request` (aún sin método envuelto en el
// paquete compartido).
export async function toggleCompletion(itemId: string, day: string = todayKey()): Promise<void> {
  await api.request("/completions/toggle", {
    method: "POST",
    body: { itemId, day },
  });
}
