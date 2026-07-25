// Único punto de acceso al SDK nativo de Google Mobile Ads.
//
// POR QUÉ ESTE ARCHIVO EXISTE: `react-native-google-mobile-ads` hace
// `TurboModuleRegistry.getEnforcing('RNGoogleMobileAdsModule')` al nivel de
// módulo. Importarlo estáticamente TIRA el bundle entero si el binario no trae el
// módulo nativo — o sea, en Expo Go y en cualquier dev build compilado antes de
// instalar el SDK. Con un `require` perezoso y guardado, la falta del módulo se
// degrada a "anuncios apagados" en vez de una pantalla roja al arrancar.
//
// Regla: NINGÚN otro archivo importa `react-native-google-mobile-ads`. Todos
// pasan por `getAdsSdk()`.

/** El namespace completo del paquete, solo como TIPO (se borra al compilar). */
export type AdsSdk = typeof import("react-native-google-mobile-ads");

/** Instancia de un anuncio recompensado (el tipo no se exporta del paquete). */
export type RewardedInstance = ReturnType<AdsSdk["RewardedAd"]["createForAdRequest"]>;

/** Lo que paga un anuncio visto completo. */
export interface AdReward {
  type: string;
  amount: number;
}

// `undefined` = todavía no se intentó; `null` = se intentó y no está.
let cache: AdsSdk | null | undefined;

export function getAdsSdk(): AdsSdk | null {
  if (cache !== undefined) return cache;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cache = require("react-native-google-mobile-ads") as AdsSdk;
  } catch (e) {
    adLog("el módulo nativo no está en este binario → anuncios apagados", e);
    cache = null;
  }
  return cache;
}

/** Log de anuncios: solo en desarrollo, nunca en la app publicada. */
export function adLog(mensaje: string, extra?: unknown): void {
  if (!__DEV__) return;
  if (extra === undefined) console.log(`[ads] ${mensaje}`);
  else console.log(`[ads] ${mensaje}`, extra);
}
