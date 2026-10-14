import * as SecureStore from "expo-secure-store";

const KEY = "recallyah.ligas.last-usage-sync-ms";
const DISTRACT_KEY = "recallyah.ligas.last-distract-seconds";
const DISTRACT_DAY_KEY = "recallyah.ligas.last-distract-day";

export async function readLastUsageSyncMs(): Promise<number | null> {
  const raw = await SecureStore.getItemAsync(KEY);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function writeLastUsageSyncMs(ms: number): Promise<void> {
  await SecureStore.setItemAsync(KEY, String(Math.trunc(ms)));
}

export async function readLastDistractSnapshot(): Promise<{ day: string; seconds: number } | null> {
  const [day, raw] = await Promise.all([
    SecureStore.getItemAsync(DISTRACT_DAY_KEY),
    SecureStore.getItemAsync(DISTRACT_KEY),
  ]);
  if (!day || !raw) return null;
  const seconds = Number(raw);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return { day, seconds };
}

export async function writeLastDistractSnapshot(day: string, seconds: number): Promise<void> {
  await Promise.all([
    SecureStore.setItemAsync(DISTRACT_DAY_KEY, day),
    SecureStore.setItemAsync(DISTRACT_KEY, String(Math.max(0, Math.trunc(seconds)))),
  ]);
}
