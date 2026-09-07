// Integración de compras de RevenueCat: init + sync del appUserID + Offering
// `default` (Pro y packs de gcoin) — ver `RevenueCatService.ts`.
export {
  initRevenueCat,
  identifyRevenueCatUser,
  logOutRevenueCatUser,
  getCustomerInfoSafe,
  isProEntitlementActive,
  reconcileProFromEntitlement,
  getDefaultOfferingSafe,
  findPackageByProductId,
  addCustomerInfoListener,
  purchasePackage,
  restorePurchases,
  type PurchaseOutcome,
} from "./RevenueCatService";
export { RevenueCatSync } from "./RevenueCatSync";
export { PRODUCT_IDS, PRO_ENTITLEMENT_ID, OFFERING_ID } from "./config";
