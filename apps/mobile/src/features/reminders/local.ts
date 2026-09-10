import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { Item } from "@recallyah/schemas";
import i18n from "../../i18n/config";
import { TIMER_NOTIF_PREFIX } from "../habits/timerNotify";

// Recordatorios de evento como los del sistema: notificación en la bandeja a la
// hora exacta, aunque la app esté cerrada, y al tocarla se abre la app.
//
// Son LOCALES (programadas en el dispositivo), no push del servidor: la hora es
// fija y conocida por el cliente, así que no hace falta red ni token. El push
// del gecko es otra cosa y vive en el backend.

const CHANNEL_ID = "recordatorios";
const REMINDER_PREFIX = "reminder:";

/** Canal de Android: sin esto las notificaciones no suenan ni se muestran. */
export async function ensureChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: i18n.t("assistant.alarmaExacta.canalNombre"),
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}

/** Pide permiso una vez. Devuelve si quedó concedido. */
export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  // En Android 12 y anteriores no hay diálogo: `canAskAgain` viene en true y
  // `requestPermissionsAsync` resuelve concedido de una.
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/** "07:30" → {hour:7, minute:30}. Devuelve null si el formato no calza. */
function parseTime(hhmm: string): { hour: number; minute: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

function triggersFor(item: Item): Notifications.NotificationTriggerInput[] {
  if (!item.reminderTime) return [];
  const at = parseTime(item.reminderTime);
  if (!at) return [];

  // Evento de fecha fija: una sola vez. Si ya pasó, no se programa.
  if (item.date) {
    const when = new Date(`${item.date}T00:00:00`);
    when.setHours(at.hour, at.minute, 0, 0);
    if (when.getTime() <= Date.now()) return [];
    return [{ type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL_ID }];
  }

  // Días específicos: una repetición semanal por día. El weekday de
  // expo-notifications va de 1 (domingo) a 7 (sábado); el nuestro de 0 a 6.
  if (item.days && item.days.length > 0) {
    return item.days.map((d) => ({
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: d + 1,
      hour: at.hour,
      minute: at.minute,
      channelId: CHANNEL_ID,
    }));
  }

  // Sin días ni fecha: todos los días.
  return [
    {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: at.hour,
      minute: at.minute,
      channelId: CHANNEL_ID,
    },
  ];
}

/**
 * Reprograma TODO desde cero con los items actuales. Es idempotente a propósito:
 * seguir el rastro de qué notificación corresponde a qué item (y cancelarlas una
 * a una al editar o archivar) es más frágil que rehacerlas.
 */
export async function syncReminders(items: Item[]): Promise<number> {
  // No usar cancelAll: borraría el aviso de fin del cronómetro.
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    existing
      .filter((n) => !String(n.identifier).startsWith(TIMER_NOTIF_PREFIX))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );

  // Los congelados (exceso del plan gratis) NO generan recordatorios: avisarle a
  // alguien de un hábito que la app no lo deja completar es cobrarle sin darle nada.
  const pending = items.filter((it) => !it.archived && !it.frozen && it.reminderTime);
  let scheduled = 0;

  for (const item of pending) {
    for (const trigger of triggersFor(item)) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${REMINDER_PREFIX}${item.id}:${scheduled}`,
        content: {
          title: item.text,
          body: item.startTime
            ? i18n.t("assistant.alarmaExacta.empiezaA", { hora: item.startTime })
            : i18n.t("assistant.alarmaExacta.esLaHora"),
          data: { itemId: item.id, isHabit: item.isHabit },
        },
        trigger,
      });
      scheduled++;
    }
  }
  return scheduled;
}

export async function cancelAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
