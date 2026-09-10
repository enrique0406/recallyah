import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

interface HabitTimerNative {
  start(title: string, endsAt: number, itemId: string, cancelLabel: string): Promise<boolean>;
  stop(): Promise<boolean>;
  status(): { status: string; itemId: string };
}

const native = requireOptionalNativeModule<HabitTimerNative>("HabitTimer");

export async function startHabitTimerNotification(
  title: string,
  endsAtMs: number,
  itemId: string,
  cancelLabel: string,
): Promise<void> {
  if (Platform.OS !== "android" || !native) return;
  await native.start(title, endsAtMs, itemId, cancelLabel);
}

export async function stopHabitTimerNotification(): Promise<void> {
  if (Platform.OS !== "android" || !native) return;
  await native.stop();
}

export function habitTimerNotificationStatus(): { status: string; itemId: string } {
  if (Platform.OS !== "android" || !native) return { status: "idle", itemId: "" };
  return native.status();
}
