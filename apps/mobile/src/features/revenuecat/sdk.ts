// Único punto de acceso al SDK nativo de RevenueCat (`react-native-purchases`).
//
// Mismo motivo que `features/ads/sdk.ts`: el paquete accede a su módulo nativo
// al importarse. En un binario donde `react-native-purchases` todavía no está
// linkeado (dev client viejo, o el paquete recién agregado sin rebuild), un
// `import` estático tira el bundle entero. Con un `require` perezoso y
// guardado, la falta del módulo se degrada a "RevenueCat apagado" en vez de una
// pantalla roja al arrancar.
//
// Regla: NINGÚN otro archivo importa `react-native-purchases` en tiempo de
// ejecución (los tipos sí, con `import type`, que se borran al compilar).
// Todos pasan por `getPurchasesSdk()`.

export type PurchasesModule = typeof import("react-native-purchases");
export type PurchasesSdk = PurchasesModule["default"];

// `undefined` = todavía no se intentó; `null` = se intentó y no está.
let cache: PurchasesModule | null | undefined;

function loadModule(): PurchasesModule | null {
  if (cache !== undefined) return cache;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cache = require("react-native-purchases") as PurchasesModule;
  } catch (e) {
    rcLog("el módulo nativo no está en este binario → RevenueCat apagado", e);
    cache = null;
  }
  return cache;
}

export function getPurchasesSdk(): PurchasesSdk | null {
  const mod = loadModule();
  return mod ? mod.default : null;
}

/** Log de RevenueCat: solo en desarrollo, nunca en la app publicada. */
export function rcLog(mensaje: string, extra?: unknown): void {
  if (!__DEV__) return;
  if (extra === undefined) console.log(`[revenuecat] ${mensaje}`);
  else console.log(`[revenuecat] ${mensaje}`, extra);
}
