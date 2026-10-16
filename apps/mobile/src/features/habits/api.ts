import type { DataSnapshot } from "@recallyah/schemas";
import { api } from "../../lib/api";
import type { ChestRef } from "../chests/api";
import { bootMark } from "../../lib/boottrace";
import { todayKey } from "./dates";

// Capa de datos de Hábitos (local a mobile), sobre el api-client existente.

export const SNAPSHOT_KEY = ["snapshot"] as const;

// Lectura del estado completo del usuario (items, completions, tags, …).
export async function fetchSnapshot(): Promise<DataSnapshot> {
  bootMark("home: GET /data (snapshot) …");
  const snap = await api.getSnapshot();
  bootMark(
    `← /data OK (${snap.items.length} items, ${snap.completions.length} completions)`,
  );
  return snap;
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

// Fija las veces hechas de un item para un día (0 = borra la completion). Para
// hábitos de varias veces/día (contador +/−). Espeja /completions/set del web.
export async function setCompletionCount(
  itemId: string,
  day: string,
  count: number,
  timerEndsAt?: string | null,
): Promise<{ monedas?: number; puntos?: number; cofres?: ChestRef[] }> {
  // El servidor devuelve las geckoins que acreditó (monedas al instante).
  return api.request<{ monedas?: number; puntos?: number; cofres?: ChestRef[] }>("/completions/set", {
    method: "POST",
    body: {
      itemId,
      day,
      count: Math.max(0, Math.round(count)),
      ...(timerEndsAt !== undefined ? { timerEndsAt } : {}),
    },
  });
}
