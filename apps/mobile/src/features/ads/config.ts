import { Platform } from "react-native";

// Configuración de AdMob. SOLO usamos anuncios RECOMPENSADOS (rewarded): ni
// banners, ni interstitials, ni app-open, ni nativos.
//
// El App ID no se usa desde JS: va en `app.json` (plugin de
// react-native-google-mobile-ads) y de ahí al AndroidManifest / Info.plist.
//   Android App ID: ca-app-pub-8879912967464787~1680954736
//   iOS App ID:     el de PRUEBA de Google (~1458002511) — ver abajo

// Ad unit REAL (la que paga). Android es lo único publicado hoy.
const REWARDED_REAL: string | null =
  Platform.OS === "android" ? "ca-app-pub-8879912967464787/9459106473" : null;

// Unidades de PRUEBA OFICIALES de Google: siempre devuelven anuncio y no
// generan ingresos ni tráfico inválido. Están copiadas a mano (son constantes
// públicas y documentadas) en vez de leerlas de `TestIds` porque importar el
// paquete acá lo cargaría al arrancar la app — ver `sdk.ts`.
const REWARDED_TEST =
  Platform.OS === "ios"
    ? "ca-app-pub-3940256099942544/1712485313"
    : "ca-app-pub-3940256099942544/5224354917";

// EL INTERRUPTOR dev/prod. En desarrollo, unidades de prueba SIEMPRE: pedir
// anuncios reales desde un build de desarrollo es tráfico inválido y motivo de
// suspensión de la cuenta de AdMob. Metro reemplaza `__DEV__` por `false` al
// compilar release, así que la app publicada usa las reales sin tocar nada.
//
// Escape para verificar las unidades reales una vez en un dev build:
//   EXPO_PUBLIC_ADS_REAL=1 pnpm start
const FORZAR_REALES = process.env.EXPO_PUBLIC_ADS_REAL === "1";

export const USANDO_ADS_DE_PRUEBA = __DEV__ && !FORZAR_REALES;

// iOS queda afuera a propósito: todavía no existe la app en AdMob, así que no hay
// ad unit real que pedir. Acá NO se pide ni un anuncio en iOS.
//
// OJO con el App ID: el SDK de Google CRASHEA AL ARRANCAR (no al inicializar) si
// el binario lo trae linkeado y falta `GADApplicationIdentifier` en el Info.plist
// — pasa aunque nunca llamemos `initialize()`. Por eso `app.json` lleva el App ID
// de PRUEBA de Google en `iosAppId`: satisface al SDK sin pedir nada.
//
// Cuando exista la app de iOS en AdMob: cambiar `iosAppId` por el REAL, poner la
// ad unit en `REWARDED_REAL` y borrar esta bandera.
export const ADS_SOPORTADO = Platform.OS === "android";

/** La unidad que se pide de verdad. `null` = no hay anuncios en esta plataforma. */
export const REWARDED_AD_UNIT_ID: string | null = USANDO_ADS_DE_PRUEBA
  ? REWARDED_TEST
  : REWARDED_REAL;

/**
 * Geckcoins que paga un anuncio visto completo. Fuente ÚNICA del monto: la
 * tarjeta de la tienda, el opt-in y el diálogo del premio lo leen de acá, así
 * que cambiándolo acá cambian los tres.
 *
 * Cuando exista `POST /coins/ad-reward`, este número tiene que quedar igual al
 * del servidor (que es el que manda de verdad) o la app va a prometer un monto
 * y el saldo va a subir otro.
 */
export const AD_REWARD_GECKCOIN = 5;

// ¿El servidor ya sabe acreditar el premio del anuncio de la tienda? Hoy NO:
// falta `POST /coins/ad-reward` (con verificación server-side de AdMob). Solo
// cambia el texto que ve el usuario al terminar el anuncio — no le prometemos un
// crédito que no va a llegar. Poner en `true` junto con el endpoint.
export const AD_REWARD_SE_ACREDITA = false;

// Anuncios NO PERSONALIZADOS, siempre. No es una preferencia: es lo que ya
// declaran la política de privacidad, los términos y `DATA-SAFETY.md`
// (`NSPrivacyTracking = false`, sin ATT en iOS, Ad ID solo para el anuncio y
// antifraude). Si algún día se activan los personalizados hay que cambiar los tres
// documentos y el manifiesto de privacidad ANTES de tocar esta línea.
export const SOLO_ADS_NO_PERSONALIZADOS = true;

// Un rewarded cargado caduca cerca de la hora. Antes de mostrar, si el que
// tenemos precargado pasó este tiempo, se descarta y se pide otro: mostrar uno
// vencido falla y el usuario ve un botón que "no hace nada".
export const AD_EDAD_MAXIMA_MS = 45 * 60 * 1000;

// Techo de espera cuando el usuario toca el botón y el anuncio todavía no está
// cargado. Sin techo, un error de red deja el botón girando para siempre.
export const AD_ESPERA_MAXIMA_MS = 12_000;
