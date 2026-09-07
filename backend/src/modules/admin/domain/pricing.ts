// Supuestos de precio para el cálculo de ingresos del backoffice.
//
// El precio real del Pro lo fija cada tienda (Play / App Store) y hoy NO se
// guarda en ninguna fila (subscriptions no tiene columna de precio). Hasta que
// exista un registro de pagos real, el backoffice estima con estos valores.
// Sobreescribibles por .env sin recompilar.
//
//   PRO_PRICE_USD           precio mensual del Pro, en USD
//   STORE_COMMISSION_PCT    comisión de la tienda, en % (Apple/Google se quedan
//                           un 15% con el programa para PYMEs / tras el primer
//                           año, 30% estándar)

export const DEFAULT_PRO_PRICE_USD = 4.99;
export const DEFAULT_STORE_COMMISSION_PCT = 15;

export interface PricingConfig {
  proPriceUsd: number;
  commissionPct: number;
}

// Aplica la comisión de la tienda: lo que realmente entra después del recorte.
export function net(grossUsd: number, commissionPct: number): number {
  return round2(grossUsd * (1 - commissionPct / 100));
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
