import { useQuery } from "@tanstack/react-query";
import { INVENTORY_KEY, fetchInventory } from "../../inventory/api";
import { useFondo } from "./useFondo";
import type { FondoId } from "./index";

/**
 * Fondos que puede usar: el crema siempre; los demás si los compró o le salieron
 * en un cofre (`user_items` fondo.*). Mientras no cargó el inventario, `null`
 * (no se bloquea nada para que no parpadee al crema).
 */
export function useFondosTiene(): Set<string> | null {
  const { data } = useQuery({ queryKey: INVENTORY_KEY, queryFn: fetchInventory });
  return data ? new Set(["crema", ...data.fondos.tiene]) : null;
}

/** Fondo elegido, o el crema si el elegido no es suyo. */
export function useFondoActivo(): FondoId {
  const id = useFondo((s) => s.id);
  const tiene = useFondosTiene();
  return !tiene || tiene.has(id) ? id : "crema";
}
