import { Linking, Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

type AuthorizationStatus = "approved" | "denied" | "notDetermined";

interface ScreenTimeNative {
  isSupported(): boolean;
  authorizationStatus(): AuthorizationStatus;
  hasSelection(): boolean;
  distractingMinutesToday(): number;
  requestAuthorization(): Promise<boolean>;
  presentPicker(): Promise<boolean>;
  ensureMonitoring(): Promise<boolean>;
}

const native = requireOptionalNativeModule<ScreenTimeNative>("ScreenTime");

export const screenTimeSupported = Platform.OS === "ios" && !!native && native.isSupported();

export function screenTimeStatus(): AuthorizationStatus {
  if (!screenTimeSupported || !native) return "notDetermined";
  return native.authorizationStatus();
}

export function hasScreenTimeAccess(): boolean {
  if (!screenTimeSupported || !native) return false;
  return native.authorizationStatus() === "approved" && native.hasSelection();
}

export async function requestScreenTimeAccess(): Promise<boolean> {
  if (!screenTimeSupported || !native) return false;
  if (native.authorizationStatus() === "denied") {
    await Linking.openSettings();
    return native.authorizationStatus() === "approved" && native.hasSelection();
  }
  const approved = native.authorizationStatus() === "approved" || (await native.requestAuthorization());
  if (!approved) return false;
  const selected = native.hasSelection() || (await native.presentPicker());
  if (selected) {
    try {
      await native.ensureMonitoring();
    } catch {
      // El monitor puede fallar si el App ID de la extensión no tiene Family Controls.
    }
  }
  return hasScreenTimeAccess();
}

export function distractingMinutesToday(): number {
  if (!hasScreenTimeAccess() || !native) return 0;
  return native.distractingMinutesToday();
}
