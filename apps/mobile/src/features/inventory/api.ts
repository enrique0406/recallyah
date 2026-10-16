import { api } from "../../lib/api";
import type { ChestKind, ChestRef } from "../chests/api";

// Inventario + consumibles de la tienda + poción activa (backend `modules/inventory`).
// Precios y saldos los pone el servidor; el cliente solo elige la moneda.

export type ConsumableKind = "protector" | "pocion_1_1" | "pocion_1_5" | "pocion_2";
export type Currency = "geckcoin" | "gcoin";

export interface InventoryState {
  items: Record<string, number>;
  boost: { kind: string; multiplier: number; endsAt: string } | null;
  precios: Record<ConsumableKind, { geckcoin: number; gcoin: number }>;
  /** Fondos: precio único (igual que los personajes) y los que ya tiene. */
  fondos: { precio: { geckcoin: number; gcoin: number }; tiene: string[] };
  cofres: Record<ChestKind, { geckcoin: number; gcoin: number }>;
  balances: { geckcoin: number; gcoin: number };
}

export const INVENTORY_KEY = ["inventory"] as const;

/** Orden en la tienda (spec Parte 10). */
export const CONSUMABLES: ConsumableKind[] = ["protector", "pocion_1_1", "pocion_1_5", "pocion_2"];

export const POTION_MULT: Record<string, number> = { pocion_1_1: 1.1, pocion_1_5: 1.5, pocion_2: 2, pocion_3: 3 };

export function fetchInventory(): Promise<InventoryState> {
  return api.request<InventoryState>("/inventory");
}

export function buyConsumable(kind: ConsumableKind, currency: Currency): Promise<InventoryState> {
  const purchaseId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return api.request<InventoryState>("/inventory/buy", { method: "POST", body: { kind, currency, purchaseId } });
}

function purchaseId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export function buyFondo(fondoId: string, currency: Currency): Promise<InventoryState> {
  return api.request<InventoryState>("/inventory/buy-fondo", { method: "POST", body: { fondoId, currency } });
}

export function buyChest(kind: ChestKind, currency: Currency): Promise<{ chest: ChestRef; state: InventoryState }> {
  return api.request<{ chest: ChestRef; state: InventoryState }>("/inventory/buy-chest", {
    method: "POST",
    body: { kind, currency, purchaseId: purchaseId() },
  });
}

export function activatePotion(kind: string): Promise<InventoryState> {
  return api.request<InventoryState>("/inventory/use", { method: "POST", body: { kind } });
}

/** Multiplicador vigente (1 si no hay poción activa). */
export function activeMultiplier(s: InventoryState | undefined, now = Date.now()): number {
  return s?.boost && Date.parse(s.boost.endsAt) > now ? s.boost.multiplier : 1;
}
