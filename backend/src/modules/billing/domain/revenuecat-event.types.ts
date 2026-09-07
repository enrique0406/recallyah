import {
  PRO_ENTITLEMENT_ID,
  type Platform,
  type SubscriptionStatus,
} from './subscription.types';

// Forma de un evento de webhook de RevenueCat (v1). Solo los campos que este
// backend usa — RevenueCat manda muchos más. Documentación:
// https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields
//
// Todo opcional a propósito: el payload lo manda un tercero y no confiamos en que
// venga completo. El handler valida lo que necesita.
export interface RevenueCatEvent {
  /** Id único del evento → ancla de idempotencia (tabla `webhook_events`). */
  id?: string;
  /**
   * INITIAL_PURCHASE | RENEWAL | CANCELLATION | UNCANCELLATION | EXPIRATION |
   * BILLING_ISSUE | PRODUCT_CHANGE | SUBSCRIPTION_PAUSED | SUBSCRIPTION_EXTENDED |
   * NON_RENEWING_PURCHASE | REFUND_REVERSED | TRANSFER | TEST | …
   *
   * OJO: RevenueCat NO manda un evento `REFUND`. Un reembolso llega como
   * `CANCELLATION` con `cancel_reason = 'CUSTOMER_SUPPORT'` (y `price` negativo).
   * Ver `isRefundEvent()`.
   */
  type?: string;
  /** Epoch ms de cuando RevenueCat generó el evento. Se reusa en los reintentos. */
  event_timestamp_ms?: number;
  /** El `appUserID` con el que el móvil llamó a `Purchases.logIn()` = `User.id`. */
  app_user_id?: string;
  original_app_user_id?: string;
  /** Otros ids del mismo subscriber (merges, login tras compra anónima). */
  aliases?: string[];
  /** En un TRANSFER, las cuentas destino. */
  transferred_to?: string[];
  transferred_from?: string[];
  /** Product ID de la tienda (`com.recallyah.pro`, `com.recallyah.gcoins.100`, …). */
  product_id?: string;
  /** Entitlements que el evento toca. `['pro']` para la suscripción Pro. */
  entitlement_ids?: string[] | null;
  /** Epoch ms. Para suscripciones: hasta cuándo vale. */
  expiration_at_ms?: number | null;
  purchased_at_ms?: number;
  /** APP_STORE | PLAY_STORE | MAC_APP_STORE | STRIPE | PROMOTIONAL | … */
  store?: string;
  /** SANDBOX | PRODUCTION */
  environment?: string;
  transaction_id?: string;
  original_transaction_id?: string;
  /** UNSUBSCRIBE | BILLING_ERROR | DEVELOPER_INITIATED | PRICE_INCREASE |
   *  CUSTOMER_SUPPORT | UNKNOWN. En un CANCELLATION, `CUSTOMER_SUPPORT` = refund. */
  cancel_reason?: string;
  expiration_reason?: string;
  /** Precio convertido a USD. `null` si se desconoce, `0` en trials, NEGATIVO en refunds. */
  price?: number | null;
  /** Moneda original de la compra (ISO 4217). Puede venir `null`. */
  currency?: string | null;
}

/** `cancel_reason` de un CANCELLATION que en realidad es un reembolso. */
export const REFUND_CANCEL_REASON = 'CUSTOMER_SUPPORT';

export interface RevenueCatWebhookBody {
  api_version?: string;
  event?: RevenueCatEvent;
}

/**
 * ¿Este evento es un reembolso? RevenueCat NO tiene evento `REFUND`: un
 * reembolso llega como `CANCELLATION` con `cancel_reason = 'CUSTOMER_SUPPORT'`
 * (refund de Apple support, de una suscripción de Play devuelta por RevenueCat,
 * de Amazon, o de una web). Además el `price` viene negativo — lo usamos como
 * respaldo por si algún store no completa `cancel_reason`.
 */
export function isRefundEvent(ev: RevenueCatEvent): boolean {
  return (
    ev.cancel_reason === REFUND_CANCEL_REASON ||
    (typeof ev.price === 'number' && ev.price < 0)
  );
}

/**
 * Mapea el tipo de evento de RevenueCat a nuestro estado normalizado de
 * suscripción. Devuelve `null` para eventos que no cambian el estado de Pro
 * (TEST, TRANSFER, NON_RENEWING_PURCHASE, …).
 *
 * `grantsPro()` (ver subscription.types) hace el resto: `canceled` con
 * `expiresAt` futuro SIGUE siendo Pro (el usuario pagó ese período).
 */
export function mapEventToSubscriptionStatus(
  ev: RevenueCatEvent,
): SubscriptionStatus | null {
  switch (ev.type) {
    case 'INITIAL_PURCHASE':
    case 'RENEWAL':
    case 'UNCANCELLATION':
    case 'PRODUCT_CHANGE':
    case 'SUBSCRIPTION_EXTENDED':
      return 'active';
    case 'REFUND_REVERSED':
      // Se revirtió un reembolso (Apple puede hacerlo): la compra vuelve a valer.
      // `grantsPro('active', expiresAt)` decide si todavía está vigente.
      return 'active';
    case 'BILLING_ISSUE':
      // El cobro falló y la tienda reintenta: sigue teniendo acceso.
      return 'grace_period';
    case 'CANCELLATION':
      // RevenueCat NO manda `REFUND`: un reembolso ES un CANCELLATION con
      // cancel_reason CUSTOMER_SUPPORT → corta al toque. Sin eso es una baja
      // voluntaria: auto-renovación apagada pero vigente hasta expiration_at_ms.
      return isRefundEvent(ev) ? 'refunded' : 'canceled';
    case 'EXPIRATION':
    case 'SUBSCRIPTION_PAUSED':
      return 'expired';
    default:
      return null;
  }
}

/** ¿El evento toca el entitlement `pro`? NUNCA se decide por product_id a secas. */
export function isProEntitlementEvent(ev: RevenueCatEvent): boolean {
  return Array.isArray(ev.entitlement_ids) && ev.entitlement_ids.includes(PRO_ENTITLEMENT_ID);
}

/**
 * Ids del subscriber a probar contra `User.id`, en orden de preferencia:
 * `app_user_id` → `original_app_user_id` → `aliases[]` → `transferred_to[]`.
 * Descarta los anónimos de RevenueCat (`$RCAnonymousID:…`) y los duplicados.
 */
export function candidateUserIds(ev: RevenueCatEvent): string[] {
  const raw = [
    ev.app_user_id,
    ev.original_app_user_id,
    ...(ev.aliases ?? []),
    ...(ev.transferred_to ?? []),
  ];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of raw) {
    if (!id || id.startsWith('$RCAnonymousID:') || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** Tienda de RevenueCat → plataforma normalizada. `null` si no es Apple/Google. */
export function storeToPlatform(store: string | undefined): Platform | null {
  switch (store) {
    case 'PLAY_STORE':
      return 'google';
    case 'APP_STORE':
    case 'MAC_APP_STORE':
      return 'apple';
    default:
      return null;
  }
}

/** Id de transacción para idempotencia (`purchase:<txId>` / `Subscription.transactionId`). */
export function transactionIdOf(ev: RevenueCatEvent): string {
  return ev.transaction_id ?? ev.original_transaction_id ?? ev.id ?? '';
}

/** Token con el que se re-consultaría a la tienda por esta suscripción. */
export function purchaseTokenOf(ev: RevenueCatEvent): string {
  return ev.original_transaction_id ?? ev.transaction_id ?? ev.id ?? '';
}
