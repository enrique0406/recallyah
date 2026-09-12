import { Platform } from "react-native";
import { PLACEHOLDER_SECONDS_DELTA } from "./api";
import {
  hasUsageAccess,
  openUsageAccessSettings,
  queryUsage,
  usageStatsSupported,
} from "../../../modules/usage-stats";
import { categoryOfPackage } from "./packageCategories";
import { readLastUsageSyncMs, writeLastUsageSyncMs } from "./lastSync";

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

// Apagado a propósito: el flujo nativo está ARMADO pero no se usa en sync
// hasta que Oscar pida activarlo (Apple aprueba Family Controls + se valida
// UsageStats). Mientras sea false, Ligas sigue mandando el delta de prueba.
export const SCREEN_TIME_LIVE = false;

// iOS: el entitlement de distribución NO está en el proyecto (rompería el
// signing de TestFlight). Ver SCREEN-TIME.md. isAvailable queda false.
const iosScreenTimeProvider: RecoveredTimeProvider = {
  id: "ios-screentime",
  async isAvailable() {
    return false;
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
    return usageStatsSupported;
  },
  async requestPermission() {
    if (!usageStatsSupported) return false;
    if (hasUsageAccess()) return true;
    await openUsageAccessSettings();
    return hasUsageAccess();
  },
  async getDeltaSeconds() {
    // Sin permiso o con el flag apagado: mismo fallback de siempre.
    if (!SCREEN_TIME_LIVE || !hasUsageAccess()) return PLACEHOLDER_SECONDS_DELTA;

    const now = Date.now();
    const last = (await readLastUsageSyncMs()) ?? now - 60 * 60 * 1000;
    const rows = queryUsage(last, now);
    const byCat: UsageByCategory = {};
    for (const row of rows) {
      const cat = categoryOfPackage(row.packageName);
      byCat[cat] = (byCat[cat] ?? 0) + row.seconds;
    }
    const elapsed = Math.max(0, Math.round((now - last) / 1000));
    await writeLastUsageSyncMs(now);
    return computeRecoveredSeconds(elapsed, byCat);
  },
};

// Elige el nativo SOLO si el flag está ON y el módulo existe. Si el usuario no
// concedió Usage Access, getDeltaSeconds sigue devolviendo el placeholder.
export async function getRecoveredTimeProvider(): Promise<RecoveredTimeProvider> {
  if (!SCREEN_TIME_LIVE) return placeholderProvider;
  const native = Platform.OS === "ios" ? iosScreenTimeProvider : androidUsageStatsProvider;
  if (await native.isAvailable()) return native;
  return placeholderProvider;
}

// Helper para los consumidores: resuelve el provider y pide el delta.
export async function readRecoveredDeltaSeconds(): Promise<number> {
  const provider = await getRecoveredTimeProvider();
  return provider.getDeltaSeconds();
}
