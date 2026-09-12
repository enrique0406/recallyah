import { Platform } from "react-native";
import { PLACEHOLDER_SECONDS_DELTA } from "./api";

// ─────────────────────────────────────────────────────────────────────────────
// Fuente del "tiempo recuperado" que suma en las ligas.
//
// MODELO (respuesta a la pregunta de producto): el tiempo recuperado premia NO
// usar apps que distraen (redes sociales, juegos, entretenimiento). Usar música
// o apps de productividad es NEUTRO: no descuenta. Es decir:
//
//     recuperado = tiempo transcurrido − tiempo en apps que distraen
//
// donde "apps que distraen" son solo las categorías marcadas abajo. Música y
// productividad NO restan.
//
// Hoy la app manda un delta fijo de prueba (PLACEHOLDER) porque falta la
// integración nativa con Screen Time (iOS) / UsageStats (Android). El resto de
// este archivo deja la arquitectura lista para enchufar esos módulos sin tocar
// el resto de la app: `useSyncRecoveredTime` ya pide el delta al provider.
// ─────────────────────────────────────────────────────────────────────────────

export type AppCategory =
  | "social"
  | "games"
  | "entertainment"
  | "music"
  | "productivity"
  | "other";

// Categorías que, si se usan, DESCUENTAN del tiempo recuperado. El resto (música,
// productividad, otras) es neutro.
export const DISTRACTING_CATEGORIES: ReadonlySet<AppCategory> = new Set<AppCategory>([
  "social",
  "games",
  "entertainment",
]);

export type UsageByCategory = Partial<Record<AppCategory, number>>;

// Función PURA (testeable, sin nativo): del tiempo transcurrido resta solo lo
// gastado en categorías que distraen. Clampa a [0, elapsed].
export function computeRecoveredSeconds(
  elapsedSeconds: number,
  usageByCategory: UsageByCategory,
): number {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) return 0;
  let distracting = 0;
  for (const [cat, secs] of Object.entries(usageByCategory) as [AppCategory, number][]) {
    if (DISTRACTING_CATEGORIES.has(cat) && Number.isFinite(secs) && secs > 0) {
      distracting += secs;
    }
  }
  const recovered = Math.trunc(elapsedSeconds) - Math.trunc(distracting);
  return Math.max(0, Math.min(Math.trunc(elapsedSeconds), recovered));
}

// Provider: da los segundos recuperados desde el último sync. Cada plataforma
// tendrá el suyo cuando exista el módulo nativo + los permisos/entitlement.
export interface RecoveredTimeProvider {
  readonly id: string;
  /** ¿Está disponible en este dispositivo/versión de la app? */
  isAvailable(): Promise<boolean>;
  /** Pide permiso al usuario (Screen Time / UsageStats). */
  requestPermission(): Promise<boolean>;
  /** Segundos recuperados desde la última llamada. */
  getDeltaSeconds(): Promise<number>;
}

// Provider temporal: mantiene el comportamiento actual (delta fijo). Se usa
// mientras no haya integración nativa, para que las ligas sigan ejercitando el
// backend sin depender de permisos.
const placeholderProvider: RecoveredTimeProvider = {
  id: "placeholder",
  async isAvailable() {
    return true;
  },
  async requestPermission() {
    return true;
  },
  async getDeltaSeconds() {
    return PLACEHOLDER_SECONDS_DELTA;
  },
};

// STUBS nativos (a completar cuando estén el módulo nativo y los permisos):
//  · iOS: Screen Time API (FamilyControls / DeviceActivity / ManagedSettings).
//    Requiere el entitlement `com.apple.developer.family-controls` (aprobación de
//    Apple) y un development build (no corre en Expo Go).
//  · Android: UsageStatsManager con el permiso especial PACKAGE_USAGE_STATS.
// Devuelven `isAvailable=false` para que el selector caiga al placeholder sin
// romper nada hasta que se implementen.
const iosScreenTimeProvider: RecoveredTimeProvider = {
  id: "ios-screentime",
  async isAvailable() {
    return false; // TODO(native): FamilyControls + DeviceActivity
  },
  async requestPermission() {
    return false;
  },
  async getDeltaSeconds() {
    return 0;
  },
};

const androidUsageStatsProvider: RecoveredTimeProvider = {
  id: "android-usagestats",
  async isAvailable() {
    return false; // TODO(native): UsageStatsManager + PACKAGE_USAGE_STATS
  },
  async requestPermission() {
    return false;
  },
  async getDeltaSeconds() {
    return 0;
  },
};

// Elige el provider nativo de la plataforma si está disponible; si no, el
// placeholder. Hoy los nativos devuelven `false`, así que siempre cae al
// placeholder — cuando se implementen, no hay que tocar a los consumidores.
export async function getRecoveredTimeProvider(): Promise<RecoveredTimeProvider> {
  const native = Platform.OS === "ios" ? iosScreenTimeProvider : androidUsageStatsProvider;
  if (await native.isAvailable()) return native;
  return placeholderProvider;
}

// Helper para los consumidores: resuelve el provider y pide el delta.
export async function readRecoveredDeltaSeconds(): Promise<number> {
  const provider = await getRecoveredTimeProvider();
  return provider.getDeltaSeconds();
}
