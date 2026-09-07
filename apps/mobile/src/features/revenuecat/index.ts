// Integración de compras de RevenueCat: init + sync del appUserID + Offerings
// (`default` = Pro, `gcoins` = packs consumibles) — ver `RevenueCatService.ts`.
export {
  initRevenueCat,
  identifyRevenueCatUser,
  logOutRevenueCatUser,
  getCustomerInfoSafe,
  isProEntitlementActive,
  reconcileProFromEntitlement,
  getOfferingSafe,
  findPackageByProductId,
  addCustomerInfoListener,
  purchasePackage,
  restorePurchases,
  type PurchaseOutcome,
} from "./RevenueCatService";
export { RevenueCatSync } from "./RevenueCatSync";
export {
  PRODUCT_IDS,
  PRO_ENTITLEMENT_ID,
  PRO_OFFERING_ID,
  GCOINS_OFFERING_ID,
} from "./config";
