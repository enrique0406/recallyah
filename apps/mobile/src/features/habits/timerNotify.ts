import * as Notifications from "expo-notifications";
import i18n from "../../i18n/config";
import { stripTags } from "./tags";

export const TIMER_NOTIF_PREFIX = "habit-timer:";

export function timerNotificationId(itemId: string, day: string): string {
  return `${TIMER_NOTIF_PREFIX}${itemId}:${day}`;
}

export async function scheduleTimerEndNotification(
  itemId: string,
  day: string,
  title: string,
  endsAt: Date,
  isHabit: boolean,
): Promise<void> {
  if (endsAt.getTime() <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    identifier: timerNotificationId(itemId, day),
    content: {
      title: stripTags(title) || title,
      body: i18n.t("habits.timer.listoCuerpo"),
      data: { type: "timer-done", itemId, day, isHabit },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: endsAt,
    },
  });
}

export async function cancelTimerEndNotification(itemId: string, day: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(timerNotificationId(itemId, day)).catch(
    () => {},
  );
}
