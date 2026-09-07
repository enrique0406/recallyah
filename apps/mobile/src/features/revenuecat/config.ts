import { Platform } from "react-native";

// RevenueCat: SOLO Public SDK Keys acá. La Secret API Key, el .p8 y el Issuer ID
// de App Store Connect NUNCA viajan al cliente — esos viven en RevenueCat/el
// backend, no en este repo.
const IOS_API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY ?? "";
const ANDROID_API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY ?? "";

/** `null` = no hay Public SDK Key para esta plataforma → RevenueCat se apaga solo. */
export const REVENUECAT_API_KEY: string | null =
  Platform.OS === "ios" ? IOS_API_KEY || null : Platform.OS === "android" ? ANDROID_API_KEY || null : null;

// Entitlement ID real de "Recallyah Pro" en RevenueCat (Project → Entitlements
// en el dashboard): "pro". Si `EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_PRO` faltara
// (build sin esa env var), `isProEntitlementActive()` devuelve siempre `false`
// en vez de romper.
export const PRO_ENTITLEMENT_ID: string | null =
  process.env.EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_PRO || null;

// Offerings de RevenueCat (Project → Offerings en el dashboard). Cada uno tiene
// un rol FIJO y NO se mezclan: resolver un pack contra el offering equivocado
// vendería otra cosa.
//   · `default` → la suscripción Pro mensual (`com.recallyah.pro`).
//   · `gcoins`  → los packs consumibles de gcoin (100 / 330 / 600).
export const PRO_OFFERING_ID = "default";
export const GCOINS_OFFERING_ID = "gcoins";

// Product IDs de Apple, ya dados de alta en RevenueCat (App Store Connect).
// Se usan tal cual los pasó el usuario — NO se inventan acá.
// Android queda pendiente: todavía no hay Product IDs de Play Store confirmados.
export const PRODUCT_IDS = {
  proMonthly: "com.recallyah.pro",
  gcoins100: "com.recallyah.gcoins.100",
  gcoins330: "com.recallyah.gcoins.330",
  gcoins600: "com.recallyah.gcoins.600",
} as const;
