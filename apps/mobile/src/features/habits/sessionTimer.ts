import type { Item } from "@recallyah/schemas";
import { stripTags } from "./tags";
import { cancelTimerEndNotification, scheduleTimerEndNotification } from "./timerNotify";
import {
  startHabitTimerNotification,
  stopHabitTimerNotification,
} from "../../../modules/timer-foreground";
import { ensurePermission } from "../reminders/local";
import i18n from "../../i18n/config";
import { timesPerDayOf } from "../../domain/lens";

type SetCount = (
  itemId: string,
  day: string,
  count: number,
  timerEndsAt?: string | null,
) => void;

const finishing = new Set<string>();

export async function startRepTimer(
  item: Item,
  day: string,
  count: number,
  durationMin: number,
  setCount: SetCount,
): Promise<Date> {
  const ends = new Date(Date.now() + durationMin * 60_000);
  setCount(item.id, day, count, ends.toISOString());
  const title = stripTags(item.text) || item.text;
  await ensurePermission();
  await scheduleTimerEndNotification(item.id, day, title, ends, item.isHabit);
  await startHabitTimerNotification(
    title,
    ends.getTime(),
    item.id,
    i18n.t("habits.contador.cancelar"),
  );
  return ends;
}

export async function clearRepTimer(
  itemId: string,
  day: string,
  count: number,
  setCount: SetCount,
): Promise<void> {
  setCount(itemId, day, count, null);
  await cancelTimerEndNotification(itemId, day);
  await stopHabitTimerNotification();
}

export async function finishDueTimer(
  item: Item,
  day: string,
  count: number,
  timerEndsAt: string | undefined,
  setCount: SetCount,
): Promise<boolean> {
  if (!timerEndsAt || Date.parse(timerEndsAt) > Date.now()) return false;
  const key = `${item.id}|${day}`;
  if (finishing.has(key)) return false;
  finishing.add(key);
  try {
    const next = Math.min(count + 1, timesPerDayOf(item));
    await clearRepTimer(item.id, day, next, setCount);
    return next > count;
  } finally {
    finishing.delete(key);
  }
}
