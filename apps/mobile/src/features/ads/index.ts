// Anuncios recompensados (AdMob). Único formato que usa la app: no hay banners,
// interstitials, app-open ni nativos. Ver `ADMOB-INTEGRATION.md`.
export {
  getAdStatus,
  initAds,
  preloadRewardedAd,
  showRewardedAd,
  subscribeAdStatus,
  type AdErrorKind,
  type AdStatus,
  type RewardedResult,
  type ShowRewardedOptions,
} from "./AdService";
export {
  ADS_SOPORTADO,
  AD_REWARD_GECKCOIN,
  AD_REWARD_SE_ACREDITA,
  USANDO_ADS_DE_PRUEBA,
} from "./config";
export type { AdReward } from "./sdk";
export { useRewardedAds, type UseRewardedAds } from "./useAds";
