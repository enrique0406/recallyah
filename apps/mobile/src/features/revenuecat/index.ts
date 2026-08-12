// Integración técnica de RevenueCat. Sin paywall, sin botones de compra, sin
// beneficios Pro activos en esta versión — ver `RevenueCatService.ts`.
export {
  initRevenueCat,
  identifyRevenueCatUser,
  logOutRevenueCatUser,
  getCustomerInfoSafe,
  isProEntitlementActive,
  getCurrentOfferingSafe,
  purchasePackage,
  restorePurchases,
  type PurchaseOutcome,
} from "./RevenueCatService";
export { RevenueCatSync } from "./RevenueCatSync";
export { PRODUCT_IDS, PRO_ENTITLEMENT_ID } from "./config";
