import * as SecureStore from "expo-secure-store";

const KEY = "recallyah.ligas.last-usage-sync-ms";

export async function readLastUsageSyncMs(): Promise<number | null> {
  const raw = await SecureStore.getItemAsync(KEY);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function writeLastUsageSyncMs(ms: number): Promise<void> {
  await SecureStore.setItemAsync(KEY, String(Math.trunc(ms)));
}
