import { api } from "../../lib/api";
import type { GeckoType } from "@recallyah/schemas";
import type { CoinBalances } from "../coins/api";

// PERSONAJES DE RACHA (geckos) comprables con monedas. Espejo del módulo `geckos`
// del backend y de la web. El servidor pone el precio; el cliente solo elige tipo
// + moneda. `owned` son los COMPRADOS — los desbloqueados por progreso los deriva
// el cliente (de los puntos de la mascota).
export interface GeckoPrices {
  geckcoin: number;
  gcoin: number;
}

export interface GeckosState {
  owned: GeckoType[];
  prices: GeckoPrices;
  balances: CoinBalances;
}

export const EMPTY_GECKOS: GeckosState = {
  owned: [],
  prices: { geckcoin: 400, gcoin: 200 },
  balances: { geckcoin: 0, gcoin: 0 },
};

export const GECKOS_KEY = ["geckos"] as const;

export function fetchGeckos(): Promise<GeckosState> {
  return api.request<GeckosState>("/geckos");
}

// Compra un gecko. Devuelve el estado nuevo (owned + saldos). Ante fallo lanza
// ApiError con el mensaje del backend ("No te alcanzan…" / "Ya tenés ese personaje.").
export function buyGecko(type: GeckoType, currency: "geckcoin" | "gcoin"): Promise<GeckosState> {
  return api.request<GeckosState>("/geckos/buy", { method: "POST", body: { type, currency } });
}
