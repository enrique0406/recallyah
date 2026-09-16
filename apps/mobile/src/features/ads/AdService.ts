import { Platform } from "react-native";
import { whenDialogSurfaceIdle } from "../../shell/dialog/dialogStore";
import {
  ADS_SOPORTADO,
  AD_EDAD_MAXIMA_MS,
  AD_ESPERA_MAXIMA_MS,
  REWARDED_AD_UNIT_ID,
  SOLO_ADS_NO_PERSONALIZADOS,
  USANDO_ADS_DE_PRUEBA,
} from "./config";
import { adLog, getAdsSdk, type AdReward, type AdsSdk, type RewardedInstance } from "./sdk";

// Servicio de anuncios RECOMPENSADOS. Singleton de módulo (como `coinFlight`):
// hay un solo SDK nativo y un solo anuncio en vuelo, así que no tiene sentido
// instanciarlo por pantalla.
//
// Ciclo de vida de un rewarded, tal como lo pide Google:
//   1. inicializar el SDK una vez (con el consentimiento ya resuelto);
//   2. PRECARGAR antes de que el usuario llegue al botón;
//   3. mostrar SOLO por gesto explícito del usuario;
//   4. tirar la instancia usada (son de un solo uso) y precargar la siguiente.
//
// Nada de esto arranca solo: `initAds()` se llama cuando el splash ya se fue
// (si UMP muestra el formulario debajo del splash, el usuario no puede tocarlo
// y los anuncios quedan apagados). `preloadRewardedAd()` sigue disparándose
// desde la pantalla que tiene el botón.

export type AdStatus =
  /** No hay anuncios en este binario/plataforma, o el usuario no dio consentimiento. */
  | "unavailable"
  /** Se puede pedir uno, pero no hay ninguno cargado. */
  | "idle"
  | "loading"
  | "ready"
  | "showing";

export type AdErrorKind =
  | "unavailable"
  | "busy"
  | "load-failed"
  | "show-failed";

export interface RewardedResult {
  /** El usuario vio el anuncio completo y le corresponde el premio. */
  earned: boolean;
  reward: AdReward | null;
  /** Por qué no se pudo, o `null` si el flujo terminó normal (aunque lo cerrara antes). */
  error: AdErrorKind | null;
}

// ─────────────────────────── estado observable ───────────────────────────

let status: AdStatus = ADS_SOPORTADO ? "idle" : "unavailable";
const oyentes = new Set<() => void>();

function setStatus(nuevo: AdStatus): void {
  if (nuevo === status) return;
  status = nuevo;
  oyentes.forEach((avisar) => avisar());
}

export function getAdStatus(): AdStatus {
  return status;
}

/** Suscripción para `useSyncExternalStore` (ver `useAds.ts`). */
export function subscribeAdStatus(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

// ─────────────────────────── arranque del SDK ───────────────────────────

let arranque: Promise<boolean> | null = null;
/** Plataforma sin SDK / sin ad unit: no vale reintentar. */
let falloPermanente = false;

/**
 * Inicializa Mobile Ads. Si ya hay un arranque en vuelo, comparte esa promesa.
 * Un fallo transitorio (timeout, red) NO se cachea: el próximo toque reintenta.
 * Sin módulo nativo o sin ad unit sí queda apagado.
 */
export function initAds(): Promise<boolean> {
  if (arranque) return arranque;
  const intento = arrancar().then((ok) => {
    if (!ok && !falloPermanente && arranque === intento) arranque = null;
    return ok;
  });
  arranque = intento;
  return intento;
}

async function arrancar(): Promise<boolean> {
  if (!ADS_SOPORTADO || !REWARDED_AD_UNIT_ID) {
    adLog("plataforma sin ad unit → anuncios apagados");
    falloPermanente = true;
    setStatus("unavailable");
    return false;
  }

  const sdk = getAdsSdk();
  if (!sdk) {
    falloPermanente = true;
    setStatus("unavailable");
    return false;
  }

  if (!(await resolverConsentimiento(sdk))) {
    setStatus("unavailable");
    return false;
  }
  if (status === "unavailable") setStatus("idle");

  try {
    // La configuración va ANTES de initialize(): después, el SDK ya armó la
    // primera petición. En desarrollo marcamos el emulador como dispositivo de
    // prueba (redundante con las TestIds, pero cubre el caso de forzar las
    // unidades reales con EXPO_PUBLIC_ADS_REAL=1).
    if (USANDO_ADS_DE_PRUEBA || __DEV__) {
      sdk.MobileAds().setRequestConfiguration({ testDeviceIdentifiers: ["EMULATOR"] });
    }
    const listo = await conTecho(
      sdk.MobileAds().initialize().then(() => true),
      15_000,
      false,
    );
    if (!listo) {
      // El SDK puede terminar de inicializar después. No lo apagamos para
      // siempre: el próximo preload reintenta. initialize() es idempotente.
      adLog("initialize() tardó demasiado; reintento en el próximo pedido");
      if (status === "unavailable") setStatus("idle");
      return false;
    }
    adLog(`SDK inicializado (unidades ${USANDO_ADS_DE_PRUEBA ? "de PRUEBA" : "REALES"})`);
    return true;
  } catch (e) {
    adLog("falló initialize()", e);
    if (status === "unavailable") setStatus("idle");
    return false;
  }
}

// Consentimiento (UMP). Obligatorio para GDPR/EEA y las leyes estatales de
// EE.UU.; fuera de esas regiones no muestra ningún formulario y sigue de largo.
// Se resuelve ANTES de inicializar: pedir anuncios sin consentimiento cuando hace
// falta es una violación de política, no un detalle.
//
// NO le ponemos techo corto: `gatherConsent` puede abrir el formulario nativo y
// el usuario tarda en leerlo. Cortarlo a los 6s dejaba canRequestAds=false y
// apagaba los anuncios hasta matar la app. Si no hay formulario, UMP vuelve
// enseguida.
async function resolverConsentimiento(sdk: AdsSdk): Promise<boolean> {
  try {
    const info = await sdk.AdsConsent.gatherConsent();
    adLog(`consentimiento: status=${info.status} canRequestAds=${info.canRequestAds}`);
    return info.canRequestAds;
  } catch (e) {
    adLog("falló el formulario de consentimiento; leo el estado guardado", e);
    try {
      return (await sdk.AdsConsent.getConsentInfo()).canRequestAds;
    } catch {
      return false;
    }
  }
}

// ─────────────────────────── el anuncio en sí ───────────────────────────

interface Slot {
  ad: RewardedInstance;
  /** Resuelve `true` cuando cargó, `false` si falló. Se puede esperar N veces. */
  cargada: Promise<boolean>;
  /** Resuelve `true` cuando el anuncio nativo ya está en pantalla. */
  abierta: Promise<boolean>;
  /** Resuelve cuando el anuncio se cerró (o falló al mostrarse). */
  cerrada: Promise<void>;
  /** Mutable: lo llena el evento EARNED_REWARD. */
  estado: { premio: AdReward | null };
  nacida: number;
  /** Da de baja los listeners. La instancia es de un solo uso: no se recicla. */
  soltar: () => void;
}

let slot: Slot | null = null;
// Callback del `show()` en curso: lo dispara EARNED_REWARD, que es el momento
// exacto en que el premio se ganó.
let onPremioActual: ((premio: AdReward) => void) | null = null;

function crearSlot(sdk: AdsSdk, unitId: string): Slot {
  const { AdEventType, RewardedAd, RewardedAdEventType } = sdk;
  const ad = RewardedAd.createForAdRequest(unitId, {
    requestNonPersonalizedAdsOnly: SOLO_ADS_NO_PERSONALIZADOS,
  });
  const bajas: Array<() => void> = [];
  const estado: { premio: AdReward | null } = { premio: null };

  let resolverCargada!: (ok: boolean) => void;
  const cargada = new Promise<boolean>((resolver) => {
    resolverCargada = resolver;
  });
  bajas.push(ad.addAdEventListener(RewardedAdEventType.LOADED, () => resolverCargada(true)));

  // OPENED solo. Un ERROR de carga no debe marcar "no se abrió" antes del show:
  // si no, un slot zombie (LOADED + ERROR después) hace que show() falle al toque.
  const abierta = new Promise<boolean>((resolver) => {
    bajas.push(ad.addAdEventListener(AdEventType.OPENED, () => resolver(true)));
  });

  let cerrar!: () => void;
  const cerrada = new Promise<void>((resolver) => {
    cerrar = resolver;
  });
  bajas.push(
    ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, (premio) => {
      adLog(`premio ganado: ${premio.amount} ${premio.type}`);
      estado.premio = premio;
      onPremioActual?.(premio);
    }),
  );
  bajas.push(ad.addAdEventListener(AdEventType.CLOSED, () => cerrar()));

  const yo: Slot = {
    ad,
    cargada,
    abierta,
    cerrada,
    estado,
    nacida: Date.now(),
    soltar: () => bajas.forEach((baja) => baja()),
  };

  bajas.push(
    ad.addAdEventListener(AdEventType.ERROR, (e) => {
      adLog("error del anuncio", e);
      resolverCargada(false);
      cerrar();
      // Slot muerto después de cargar: si lo dejamos en "ready", el próximo
      // show() tira o no abre. Lo tiramos salvo que ya estemos mostrándolo
      // (ahí `cerrada` destraba el show).
      if (slot === yo && status !== "showing") {
        descartarSlot();
        setStatus("idle");
      }
    }),
  );

  ad.load();
  return yo;
}

function descartarSlot(): void {
  slot?.soltar();
  slot = null;
}

/**
 * Pide el próximo anuncio en segundo plano. Llamalo al entrar a la pantalla que
 * tiene el botón, no al arrancar la app: un anuncio pedido y nunca mostrado
 * ensucia las métricas de AdMob (y caduca a la hora).
 *
 * No hace nada si ya hay uno cargado, uno cargando, o uno en pantalla.
 */
export function preloadRewardedAd(): void {
  void asegurarCargado();
}

// Devuelve la promesa de carga del slot vigente, creándolo si hace falta.
async function asegurarCargado(): Promise<boolean> {
  if (!(await initAds())) return false;

  const sdk = getAdsSdk();
  if (!sdk || !REWARDED_AD_UNIT_ID) return false;
  if (status === "showing") return false;

  // Un rewarded viejo falla al mostrarse: si caducó, lo tiramos y pedimos otro.
  if (slot && Date.now() - slot.nacida > AD_EDAD_MAXIMA_MS) {
    adLog("el anuncio precargado caducó → pido otro");
    descartarSlot();
  }

  if (!slot) {
    slot = crearSlot(sdk, REWARDED_AD_UNIT_ID);
    setStatus("loading");
  }

  const actual = slot;
  const ok = await actual.cargada;
  // Otro `show()` pudo haber reemplazado el slot mientras esperábamos.
  if (slot === actual) setStatus(ok ? "ready" : "idle");
  if (!ok && slot === actual) descartarSlot();
  return ok;
}

export interface ShowRewardedOptions {
  /**
   * Se dispara UNA vez, en el momento en que el usuario completa el anuncio.
   * Acá va el crédito de geckcoins (idealmente contra el backend, con
   * verificación server-side de AdMob).
   */
  onEarnedReward?: (premio: AdReward) => void;
}

/**
 * Muestra un anuncio recompensado. SOLO llamarlo desde un gesto explícito del
 * usuario (un botón) — mostrar rewarded sin que lo pidan viola las políticas de
 * Google. Nunca tira: informa el problema en `error`.
 *
 * Al terminar deja pedido el anuncio siguiente.
 */
export async function showRewardedAd(
  opciones: ShowRewardedOptions = {},
): Promise<RewardedResult> {
  if (status === "showing") return { earned: false, reward: null, error: "busy" };

  // AdMob no puede presentarse encima de un <Modal> de RN: en iOS el video no
  // abre (o abre detrás) y la UI se queda congelada. Esperamos a que el
  // diálogo de opt-in y cualquier otro Modal nativo hayan cerrado de verdad
  // (`onDismiss` en iOS), no solo a que JS haya puesto visible=false.
  await whenDialogSurfaceIdle();
  // Un frame extra después del onDismiss nativo: iOS a veces presenta AdMob
  // sobre el VC que todavía se está yendo.
  await new Promise((r) => setTimeout(r, Platform.OS === "ios" ? 280 : 50));

  // Si el usuario tocó antes de que el precargado esté listo, lo esperamos con
  // techo: mejor un aviso a los 12s que un botón girando para siempre.
  const cargado = await conTecho(asegurarCargado(), AD_ESPERA_MAXIMA_MS, false);
  const actual = slot;
  if (!cargado || !actual) {
    const error: AdErrorKind = status === "unavailable" ? "unavailable" : "load-failed";
    if (error === "load-failed") preloadRewardedAd();
    return { earned: false, reward: null, error };
  }

  setStatus("showing");
  onPremioActual = opciones.onEarnedReward ?? null;

  // OPENED = el VC nativo ya está al frente. Si llega CLOSED/ERROR sin OPENED,
  // el show falló (no el techo de 8s, que abría un diálogo encima del video).
  void Promise.resolve(actual.ad.show()).then(
    () => undefined,
    (e) => adLog("show() rechazó", e),
  );
  const mostro = await conTecho(
    Promise.race([actual.abierta.then(() => true), actual.cerrada.then(() => false)]),
    8_000,
    false,
  );
  if (!mostro) {
    adLog("el anuncio no llegó a abrirse");
    onPremioActual = null;
    descartarSlot();
    setStatus("idle");
    preloadRewardedAd();
    return { earned: false, reward: null, error: "show-failed" };
  }

  await conTecho(actual.cerrada.then(() => true), 180_000, false);
  const premio = actual.estado.premio;
  onPremioActual = null;
  descartarSlot();
  setStatus("idle");
  preloadRewardedAd();

  return { earned: !!premio, reward: premio, error: null };
}

// Techo de tiempo sin `reject`: al vencerse resuelve con el valor de respaldo.
function conTecho<T>(promesa: Promise<T>, ms: number, respaldo: T): Promise<T> {
  return new Promise<T>((resolver) => {
    const reloj = setTimeout(() => {
      adLog(`se venció la espera de ${ms}ms`);
      resolver(respaldo);
    }, ms);
    void promesa.then(
      (valor) => {
        clearTimeout(reloj);
        resolver(valor);
      },
      () => {
        clearTimeout(reloj);
        resolver(respaldo);
      },
    );
  });
}
