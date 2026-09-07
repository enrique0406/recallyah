// Estado de una suscripción, normalizado: las dos tiendas dicen lo mismo de forma
// distinta, y el resto del backend no debería tener que saber cuál es cuál.
export type SubscriptionStatus =
  | 'active' // pagada y vigente
  | 'grace_period' // falló el cobro, la tienda reintenta: SIGUE siendo Pro
  | 'canceled' // no se renueva más, pero sigue vigente hasta expiresAt
  | 'expired' // se acabó: ya no es Pro
  | 'refunded'; // le devolvieron la plata: ya no es Pro (y es inmediato)

export type Platform = 'google' | 'apple';

// Da Pro o no. `canceled` la da: el usuario pagó ese período y le corresponde
// hasta el final, aunque ya no vaya a renovar. Confundir "canceló" con "se venció"
// es el error clásico que le saca el Pro a alguien que todavía lo pagó.
export function grantsPro(status: SubscriptionStatus, expiresAt: Date | null): boolean {
  if (status === 'expired' || status === 'refunded') return false;
  if (status === 'canceled') return expiresAt ? expiresAt.getTime() > Date.now() : false;
  return true; // active | grace_period
}

// Lo que devuelve un verificador de tienda: los datos crudos ya normalizados.
export interface StoreSubscription {
  platform: Platform;
  productId: string;
  transactionId: string;
  purchaseToken: string;
  status: SubscriptionStatus;
  expiresAt: Date | null;
  autoRenewing: boolean;
}

// Product ID de la suscripción Pro mensual. Coincide EXACTAMENTE con lo dado de
// alta en App Store Connect / Play Console y con lo que el móvil pide a RevenueCat.
// Se usa como fallback (google-play.verifier) cuando la tienda no devuelve el id.
export const PRO_PRODUCT_ID = 'com.recallyah.pro';

// Entitlement de "Recallyah Pro" en RevenueCat (Project → Entitlements). Es lo que
// decide si un evento de webhook es de Pro — NUNCA el product_id a secas, que puede
// cambiar (planes, ofertas) sin que cambie el entitlement.
export const PRO_ENTITLEMENT_ID = 'pro';
