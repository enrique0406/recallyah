import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

export interface UsageRow {
  packageName: string;
  seconds: number;
}

interface UsageStatsNative {
  hasUsageAccess(): boolean;
  openSettings(): Promise<boolean>;
  queryUsage(fromMs: number, toMs: number): UsageRow[];
}

// Igual que ExactAlarm: optional, para no crashear en un dev client viejo o Expo Go.
const native = requireOptionalNativeModule<UsageStatsNative>("UsageStats");

export const usageStatsSupported = Platform.OS === "android" && !!native;

export function hasUsageAccess(): boolean {
  if (!usageStatsSupported || !native) return false;
  return native.hasUsageAccess();
}

/** Abre Ajustes → Acceso especial → Uso de datos de apps. No hay diálogo in-app. */
export async function openUsageAccessSettings(): Promise<boolean> {
  if (!usageStatsSupported || !native) return false;
  return native.openSettings();
}

export function queryUsage(fromMs: number, toMs: number): UsageRow[] {
  if (!usageStatsSupported || !native) return [];
  if (!native.hasUsageAccess()) return [];
  return native.queryUsage(fromMs, toMs) ?? [];
}
