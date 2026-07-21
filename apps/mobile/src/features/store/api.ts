import { api } from "../../lib/api";
import type { CoinBalances } from "../coins/api";

// Datos de la TIENDA (catálogo de paquetes de colores). Espejo de
// `recallyah/frontend/src/data/storeCatalog.ts`. El servidor pone catálogo,
// precios y posesión; el cliente solo manda el sku al comprar.

export interface StoreCatalogItem {
  sku: string;
  name: string;
  description: string;
  price: number;
  currency: "geckcoin" | "gcoin";
  /** 'color' = paquete de colores; 'skin' = diseño de tarjeta. Ausente = color. */
  kind?: "color" | "skin";
}

export interface StoreState {
  catalog: StoreCatalogItem[];
  ownedSkus: string[];
  balances: CoinBalances;
}

export const EMPTY_STORE: StoreState = {
  catalog: [],
  ownedSkus: [],
  balances: { geckcoin: 0, gcoin: 0 },
};

// Clave propia de react-query. La tienda no viaja en el snapshot: cambia al
// comprar, no al palomear, y dos consumidores (tienda + picker de estilo)
// comparten una sola llamada.
export const STORE_KEY = ["store"] as const;

export function fetchStore(): Promise<StoreState> {
  return api.request<StoreState>("/store");
}

// Compra un SKU. El servidor pone el precio; acá solo va el sku. Devuelve el
// estado nuevo (saldos + inventario). Ante fallo lanza ApiError con el mensaje
// del backend ("No te alcanzan…" / "Ya tenés ese artículo.").
export function buyItem(sku: string): Promise<StoreState> {
  return api.request<StoreState>("/store/buy", { method: "POST", body: { sku } });
}
