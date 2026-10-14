import { api } from "../../lib/api";

// Espejo de la respuesta de /coins del backend.
//
// GEMELO de `recallyah/frontend/src/data/coins.ts`. Los nombres son los del
// servidor (mezcla de inglés y español) A PROPÓSITO: renombrarlos acá crearía un
// segundo vocabulario para las mismas cosas, y con dos monedas que se escriben
// parecido eso es justo lo que no conviene.
export interface CoinBalances {
  geckcoin: number;
  gcoin: number;
}

export interface PendingDay {
  /** Día CERRADO pendiente de cobro ("YYYY-MM-DD"), o null si no hay tarjeta. */
  day: string | null;
  programados: number;
  cumplidos: number;
  cap: number;
  cobrable: number;
  cobrado: boolean;
  /** El servidor ofrece el ×2. Exige tener el día YA cobrado, así que en esta
   *  tarjeta (que solo se ve SIN cobrar) siempre llega en false: para el botón
   *  se usa `adsHabilitados`. */
  puedeDuplicar: boolean;
  /** ADS_ENABLED del servidor, sin la condición de haber cobrado. */
  adsHabilitados: boolean;
}

export interface CoinsState {
  balances: CoinBalances;
  pending: PendingDay;
}

export const EMPTY_COINS: CoinsState = {
  balances: { geckcoin: 0, gcoin: 0 },
  pending: {
    day: null,
    programados: 0,
    cumplidos: 0,
    cap: 0,
    cobrable: 0,
    cobrado: false,
    puedeDuplicar: false,
    adsHabilitados: false,
  },
};

// Clave propia de react-query: las monedas NO viajan en el snapshot (`/data`).
// Son otro endpoint con otro ciclo de vida — cambian al cobrar, no al palomear —
// y meterlas en SNAPSHOT_KEY obligaría a recargar los ~950 completions cada vez
// que el saldo se mueve.
export const COINS_KEY = ["coins"] as const;

// Las tres llamadas devuelven el CoinsState COMPLETO, así que un cobro no
// necesita refetch: la respuesta del POST ya es el estado nuevo.
export function fetchCoins(): Promise<CoinsState> {
  return api.request<CoinsState>("/coins");
}

// Acepta las monedas del día cerrado. Idempotente en el servidor (la clave
// `daily:<día>` del libro mayor), así que un doble tap no acredita dos veces.
export function claimDaily(): Promise<CoinsState> {
  return api.request<CoinsState>("/coins/claim", { method: "POST" });
}

// Duplica lo cobrado tras ver un anuncio. Responde 403 mientras ADS_ENABLED esté
// apagado en el backend, que es el estado normal por ahora.
//
// El anuncio SÍ se muestra antes de llamar acá: `DailyRewardCard` exige un
// rewarded de AdMob visto completo (ver `src/features/ads/`). Falta lo del
// servidor: hoy este endpoint confía en el cliente. Antes de encender
// ADS_ENABLED conviene validarlo con la verificación server-side (SSV) de AdMob.
export function claimAdBonus(): Promise<CoinsState> {
  return api.request<CoinsState>("/coins/ad-bonus", { method: "POST" });
}

// Rewarded de la tienda: +AD_REWARD_GECKCOIN por cada anuncio visto completo.
// `watchId` es la clave de idempotencia de ESE visionado: un reintento del mismo
// anuncio no acredita dos veces; el siguiente anuncio manda otro id.
export function claimAdReward(watchId: string): Promise<CoinsState> {
  return api.request<CoinsState>("/coins/ad-reward", {
    method: "POST",
    body: { watchId },
  });
}
