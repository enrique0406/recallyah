import { api } from "../../lib/api";

// Cofres (spec Parte 8). El SERVIDOR sortea el premio (backend
// `modules/chests`); el teléfono solo anima la ruleta hasta lo que le devuelven.

export type ChestKind = "comun" | "morado";

export type InventoryKind =
  | "pocion_1_1"
  | "pocion_1_5"
  | "pocion_2"
  | "pocion_3"
  | "protector"
  | "cupo_event"
  | "cupo_routine"
  | "cupo_habit"
  | "ia_extra";

export type Prize =
  | { type: "geckcoin"; amount: number }
  | { type: "gcoin"; amount: number }
  | { type: "xp"; amount: number }
  | { type: "item"; kind: InventoryKind; amount: number }
  | { type: "fondo"; fondoId?: string };

export interface ChestRef {
  id: string;
  kind: ChestKind;
  /** rutinas | desafio | liga | anuncio | admin */
  source?: string;
}

export interface ChestsState {
  cerrados: ChestRef[];
  rutinas: { hechas: number; porCofre: number };
  faltanMorado: number;
}

export const CHESTS_KEY = ["chests"] as const;

export function fetchChests(): Promise<ChestsState> {
  return api.request<ChestsState>("/chests");
}

export function openChest(id: string): Promise<{ kind: ChestKind; prize: Prize }> {
  return api.request<{ kind: ChestKind; prize: Prize }>(`/chests/${id}/open`, { method: "POST" });
}

/** "Ver anuncio = 1 cofre común": se llama al terminar el anuncio. */
export function chestFromAd(watchId: string): Promise<ChestRef | null> {
  return api.request<ChestRef | null>("/chests/ad", { method: "POST", body: { watchId } });
}

/**
 * Premios que la ruleta muestra pasando (solo decoración: el que vale es el del
 * servidor). Mismos de `backend/src/core/domain/chests.ts`.
 */
export const ROULETTE_DECOR: Record<ChestKind, Prize[]> = {
  comun: [
    { type: "geckcoin", amount: 15 },
    { type: "item", kind: "pocion_1_1", amount: 1 },
    { type: "geckcoin", amount: 30 },
    { type: "xp", amount: 50 },
    { type: "geckcoin", amount: 60 },
    { type: "item", kind: "pocion_2", amount: 1 },
    { type: "geckcoin", amount: 100 },
    { type: "item", kind: "ia_extra", amount: 1 },
    { type: "item", kind: "pocion_3", amount: 1 },
    { type: "item", kind: "cupo_habit", amount: 1 },
  ],
  morado: [
    { type: "geckcoin", amount: 50 },
    { type: "gcoin", amount: 5 },
    { type: "geckcoin", amount: 100 },
    { type: "fondo" },
    { type: "gcoin", amount: 10 },
    { type: "xp", amount: 100 },
    { type: "geckcoin", amount: 150 },
    { type: "item", kind: "pocion_2", amount: 1 },
    { type: "gcoin", amount: 20 },
    { type: "item", kind: "protector", amount: 1 },
  ],
};
