import type { CustomerInfo, PurchasesPackage, PurchasesOffering } from "react-native-purchases";
import { PRO_ENTITLEMENT_ID, REVENUECAT_API_KEY } from "./config";
import { getPurchasesSdk, rcLog } from "./sdk";

// Capa central de RevenueCat. Solo plomería técnica: acá NO hay UI, ni
// paywall, ni nada que le muestre precios o botones de compra al usuario — eso
// llega en otra versión. Todo lo de acá está diseñado para no poder romper el
// arranque ni el uso gratuito de la app: sin API key, sin módulo nativo o con
// cualquier error del SDK, cada función se degrada a "no disponible" en vez de
// tirar.

let arranque: Promise<boolean> | null = null;
/** `appUserID` con el que ya se llamó `logIn()`. `null` = anónimo (sin sesión). */
let identificadoComo: string | null = null;

/**
 * Configura el SDK una sola vez (idempotente: llamarlo de nuevo devuelve la
 * misma promesa). Arranca SIEMPRE anónimo — el `appUserID` real se asocia
 * después con `identifyRevenueCatUser()`, cuando la sesión ya resolvió (ver
 * `RevenueCatSync`). Resuelve `false` si no se puede usar en este
 * binario/plataforma.
 */
export function initRevenueCat(): Promise<boolean> {
  arranque ??= arrancar();
  return arranque;
}

async function arrancar(): Promise<boolean> {
  if (!REVENUECAT_API_KEY) {
    rcLog("sin Public SDK Key para esta plataforma → apagado");
    return false;
  }
  const Purchases = getPurchasesSdk();
  if (!Purchases) return false;

  try {
    Purchases.configure({ apiKey: REVENUECAT_API_KEY });
    rcLog("SDK configurado (anónimo)");
    return true;
  } catch (e) {
    rcLog("falló configure()", e);
    return false;
  }
}

/**
 * Asocia el `appUserID` ESTABLE de Recallyah (el `id` de `AuthUser`, no el
 * email) con RevenueCat. La llama `RevenueCatSync` al loguear, o si ya había
 * sesión al arrancar. No hace nada si RevenueCat no está disponible o si ya
 * estaba identificado con ese mismo id.
 */
export async function identifyRevenueCatUser(appUserID: string): Promise<void> {
  if (!(await initRevenueCat())) return;
  if (identificadoComo === appUserID) return;
  const Purchases = getPurchasesSdk();
  if (!Purchases) return;
  try {
    await Purchases.logIn(appUserID);
    identificadoComo = appUserID;
    rcLog(`usuario identificado: ${appUserID}`);
  } catch (e) {
    rcLog("falló logIn()", e);
  }
}

/**
 * Vuelve al `appUserID` anónimo de RevenueCat. La llama `RevenueCatSync` al
 * cerrar sesión, para que la próxima cuenta que loguee en este dispositivo no
 * herede el `CustomerInfo` de la anterior.
 */
export async function logOutRevenueCatUser(): Promise<void> {
  if (identificadoComo === null) return; // ya anónimo: nada que deshacer
  const Purchases = getPurchasesSdk();
  if (!Purchases) return;
  try {
    await Purchases.logOut();
    identificadoComo = null;
    rcLog("usuario desidentificado (logOut)");
  } catch (e) {
    rcLog("falló logOut()", e);
  }
}

/** `CustomerInfo` actual, o `null` si RevenueCat no está disponible o falló. */
export async function getCustomerInfoSafe(): Promise<CustomerInfo | null> {
  if (!(await initRevenueCat())) return null;
  const Purchases = getPurchasesSdk();
  if (!Purchases) return null;
  try {
    return await Purchases.getCustomerInfo();
  } catch (e) {
    rcLog("falló getCustomerInfo()", e);
    return null;
  }
}

/**
 * ¿Está activo el entitlement de Pro? Devuelve `false` (nunca revienta) si
 * todavía no tenemos `PRO_ENTITLEMENT_ID` configurado — ver `config.ts`.
 */
export function isProEntitlementActive(info: CustomerInfo | null): boolean {
  if (!info || !PRO_ENTITLEMENT_ID) return false;
  return Boolean(info.entitlements.active[PRO_ENTITLEMENT_ID]);
}

/** El `Offering` actual configurado en RevenueCat, o `null` si no hay o falló. */
export async function getCurrentOfferingSafe(): Promise<PurchasesOffering | null> {
  if (!(await initRevenueCat())) return null;
  const Purchases = getPurchasesSdk();
  if (!Purchases) return null;
  try {
    const offerings = await Purchases.getOfferings();
    return offerings.current;
  } catch (e) {
    rcLog("falló getOfferings()", e);
    return null;
  }
}

export interface PurchaseOutcome {
  ok: boolean;
  /** El usuario cerró la hoja de compra sin pagar: no es un error real. */
  cancelled: boolean;
  customerInfo: CustomerInfo | null;
  error: string | null;
}

/**
 * Compra un `PurchasesPackage`. PREPARADA pero SIN NINGÚN llamador todavía: no
 * hay paywall ni botón de compra en esta versión (ver `ProUpgrade.tsx`, que
 * sigue usando `expo-iap` — no se tocó). Queda lista para cuando se active la
 * monetización.
 */
export async function purchasePackage(pkg: PurchasesPackage): Promise<PurchaseOutcome> {
  const Purchases = getPurchasesSdk();
  if (!Purchases) {
    return { ok: false, cancelled: false, customerInfo: null, error: "RevenueCat no disponible" };
  }
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return { ok: true, cancelled: false, customerInfo, error: null };
  } catch (e) {
    const err = e as { userCancelled?: boolean; message?: string };
    return {
      ok: false,
      cancelled: Boolean(err.userCancelled),
      customerInfo: null,
      error: err.userCancelled ? null : (err.message ?? "purchase failed"),
    };
  }
}

/** "Restaurar compras" (obligatorio para Apple 3.1.1). PREPARADA, sin UI todavía. */
export async function restorePurchases(): Promise<CustomerInfo | null> {
  const Purchases = getPurchasesSdk();
  if (!Purchases) return null;
  try {
    return await Purchases.restorePurchases();
  } catch (e) {
    rcLog("falló restorePurchases()", e);
    return null;
  }
}
