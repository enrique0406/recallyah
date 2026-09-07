import type { CustomerInfo, PurchasesPackage, PurchasesOffering } from "react-native-purchases";
import type { AuthUser } from "@recallyah/schemas";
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

/**
 * Refleja el entitlement `pro` de RevenueCat en `user.isPro`. SOLO lo ENCIENDE:
 * apagar el Pro es cosa del backend (una cuenta con Pro regalado —`proSource:
 * 'grant'`— no tiene entitlement y no debe perderlo por esto). Devuelve `true`
 * si cambió algo. Es la ÚNICA vía por la que una compra de RevenueCat se refleja
 * en la app mientras el backend no consuma el estado de RevenueCat.
 */
export function reconcileProFromEntitlement(
  info: CustomerInfo | null,
  user: AuthUser | null,
  setUser: (u: AuthUser) => void,
): boolean {
  if (user && !user.isPro && isProEntitlementActive(info)) {
    setUser({ ...user, isPro: true });
    return true;
  }
  return false;
}

/**
 * El `Offering` `offeringId` de RevenueCat (Project → Offerings), o `null` si no
 * existe / RevenueCat no está disponible / falló.
 *
 * `fallbackToCurrent` es SOLO para Pro: si `default` se renombrara en el
 * dashboard, `offerings.current` sigue apuntando a la suscripción. Para gcoin NO
 * se usa — `current` es el offering de Pro y traería el pack equivocado (o
 * ninguno).
 */
export async function getOfferingSafe(
  offeringId: string,
  { fallbackToCurrent = false }: { fallbackToCurrent?: boolean } = {},
): Promise<PurchasesOffering | null> {
  if (!(await initRevenueCat())) return null;
  const Purchases = getPurchasesSdk();
  if (!Purchases) return null;
  try {
    const offerings = await Purchases.getOfferings();
    return (
      offerings.all[offeringId] ??
      (fallbackToCurrent ? offerings.current ?? null : null)
    );
  } catch (e) {
    rcLog(`falló getOfferings() ("${offeringId}")`, e);
    return null;
  }
}

/**
 * Busca en un Offering el `Package` cuyo producto de tienda es `productId`.
 * En Android, el base plan de una suscripción viaja como `<subId>:<basePlan>`
 * (ej. `com.recallyah.pro:monthly`), así que también matchea por prefijo.
 */
export function findPackageByProductId(
  offering: PurchasesOffering,
  productId: string,
): PurchasesPackage | null {
  return (
    offering.availablePackages.find(
      (p) =>
        p.product.identifier === productId ||
        p.product.identifier.startsWith(`${productId}:`),
    ) ?? null
  );
}

/**
 * Escucha cambios de `CustomerInfo` (renovación, compra hecha en otro
 * dispositivo, family sharing). Devuelve una función para desuscribirse.
 * Degrada a no-op si no hay módulo nativo.
 */
export function addCustomerInfoListener(
  listener: (info: CustomerInfo) => void,
): () => void {
  const Purchases = getPurchasesSdk();
  if (!Purchases) return () => {};
  try {
    Purchases.addCustomerInfoUpdateListener(listener);
    return () => {
      try {
        Purchases.removeCustomerInfoUpdateListener(listener);
      } catch {
        /* no-op: el SDK ya no está */
      }
    };
  } catch (e) {
    rcLog("no se pudo registrar el listener de CustomerInfo", e);
    return () => {};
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
 * Compra un `PurchasesPackage` (Pro o packs de gcoin). RevenueCat valida el
 * recibo contra la tienda; el `customerInfo` que devuelve es la fuente de verdad
 * (para Pro se lee el entitlement `pro`, ver `reconcileProFromEntitlement`).
 */
export async function purchasePackage(pkg: PurchasesPackage): Promise<PurchaseOutcome> {
  if (!(await initRevenueCat())) {
    return { ok: false, cancelled: false, customerInfo: null, error: "RevenueCat no disponible" };
  }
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

/** "Restaurar compras" (obligatorio para Apple 3.1.1). Devuelve el `CustomerInfo`
 *  ya sincronizado con la tienda, o `null` si RevenueCat no está disponible. */
export async function restorePurchases(): Promise<CustomerInfo | null> {
  if (!(await initRevenueCat())) return null;
  const Purchases = getPurchasesSdk();
  if (!Purchases) return null;
  try {
    return await Purchases.restorePurchases();
  } catch (e) {
    rcLog("falló restorePurchases()", e);
    return null;
  }
}
