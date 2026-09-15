import { Platform } from "react-native";
import { PLACEHOLDER_SECONDS_DELTA } from "./api";
import {
  hasUsageAccess,
  openUsageAccessSettings,
  queryUsage,
  usageStatsSupported,
} from "../../../modules/usage-stats";
import { categoryOfPackage } from "./packageCategories";
import {
  readLastDistractSnapshot,
  readLastUsageSyncMs,
  writeLastDistractSnapshot,
  writeLastUsageSyncMs,
} from "./lastSync";
import {
  distractingMinutesToday,
  hasScreenTimeAccess,
  requestScreenTimeAccess,
  screenTimeSupported,
} from "../../../modules/screen-time";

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
// Android: UsageStats. iOS: Family Controls + Device Activity (umbral en minutos).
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

export const SCREEN_TIME_LIVE = true;

function todayKey(ms = Date.now()): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function startOfLocalDayMs(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// iOS: Device Activity solo da el piso de minutos distractores DESDE LAS 00:00.
// elapsed tiene que usar esa misma ventana. El `now - 1h` inicial restaba un
// día entero de redes a 60 min de reloj y dejaba ~0–15 min salvados.
export function iosElapsedWindow(
  nowMs: number,
  lastSyncMs: number | null,
): { windowStartMs: number; elapsedSeconds: number; day: string } {
  const day = todayKey(nowMs);
  const startOfToday = startOfLocalDayMs(nowMs);
  const windowStartMs =
    lastSyncMs != null && Number.isFinite(lastSyncMs) && lastSyncMs >= startOfToday
      ? lastSyncMs
      : startOfToday;
  const elapsedSeconds = Math.max(0, Math.round((nowMs - windowStartMs) / 1000));
  return { windowStartMs, elapsedSeconds, day };
}

type PendingIosCommit = {
  at: number;
  day: string;
  distractSeconds: number;
};

let pendingIosCommit: PendingIosCommit | null = null;

/** Persiste el cursor iOS solo después de un POST /ligas/sync 200. */
export async function commitIosRecoveredTimeSync(): Promise<void> {
  const pending = pendingIosCommit;
  pendingIosCommit = null;
  if (!pending) return;
  await writeLastUsageSyncMs(pending.at);
  await writeLastDistractSnapshot(pending.day, pending.distractSeconds);
}

let pendingAndroidCommitAt: number | null = null;

/** Persiste lastUsageSyncMs de Android solo después de un POST /ligas/sync 200. */
export async function commitAndroidRecoveredTimeSync(): Promise<void> {
  const at = pendingAndroidCommitAt;
  pendingAndroidCommitAt = null;
  if (at == null) return;
  await writeLastUsageSyncMs(at);
}

const iosScreenTimeProvider: RecoveredTimeProvider = {
  id: "ios-screentime",
  async isAvailable() {
    return screenTimeSupported;
  },
  async requestPermission() {
    return requestScreenTimeAccess();
  },
  async getDeltaSeconds() {
    pendingIosCommit = null;
    if (!hasScreenTimeAccess()) return 0;

    const now = Date.now();
    const last = await readLastUsageSyncMs();
    const { elapsedSeconds, day } = iosElapsedWindow(now, last);
    const distractNow = Math.max(0, distractingMinutesToday()) * 60;
    const snap = await readLastDistractSnapshot();
    const distractThen = snap && snap.day === day ? snap.seconds : 0;
    const distractDelta = Math.max(0, distractNow - distractThen);
    pendingIosCommit = { at: now, day, distractSeconds: distractNow };
    return computeRecoveredSeconds(elapsedSeconds, { social: distractDelta });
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
    // Sin permiso: 0. No inventamos los 60s de prueba — eso inflaba el
    // acumulador de por vida sin haber dejado las redes.
    pendingAndroidCommitAt = null;
    if (!hasUsageAccess()) return 0;

    const now = Date.now();
    const last = await readLastUsageSyncMs();
    const startOfToday = startOfLocalDayMs(now);
    // Misma ventana para elapsed y queryUsage. Sin last de hoy → desde las 00:00
    // (UsageStats suele devolver el bucket del día; el tope de 1h lo desalineaba).
    const windowStart =
      last != null && Number.isFinite(last) && last >= startOfToday ? last : startOfToday;
    const rows = queryUsage(windowStart, now);
    const byCat: UsageByCategory = {};
    for (const row of rows) {
      const cat = categoryOfPackage(row.packageName);
      byCat[cat] = (byCat[cat] ?? 0) + row.seconds;
    }
    const elapsed = Math.max(0, Math.round((now - windowStart) / 1000));
    pendingAndroidCommitAt = now;
    return computeRecoveredSeconds(elapsed, byCat);
  },
};

// Android → UsageStats. iOS nativo → Screen Time. Expo Go / sin módulo → placeholder.
export async function getRecoveredTimeProvider(): Promise<RecoveredTimeProvider> {
  if (!SCREEN_TIME_LIVE) return placeholderProvider;
  if (Platform.OS === "android" && (await androidUsageStatsProvider.isAvailable())) {
    return androidUsageStatsProvider;
  }
  if (Platform.OS === "ios" && (await iosScreenTimeProvider.isAvailable())) {
    return iosScreenTimeProvider;
  }
  return placeholderProvider;
}

// Helper para los consumidores: resuelve el provider y pide el delta.
export async function readRecoveredDeltaSeconds(): Promise<number> {
  const provider = await getRecoveredTimeProvider();
  return provider.getDeltaSeconds();
}
