import { LocalNotifications } from '@capacitor/local-notifications';
import type { Item, Weekday } from '@/domain/types';
import { stripTags } from '@/domain/tags';
import i18n from '@/i18n/appI18n';
import { IS_NATIVE } from './native';

// ───────────────────────────────────────────────────────────────────────────
// PREPARADO, TODAVÍA NO CABLEADO.
// Recordatorios REALES del sistema operativo (a diferencia de los in-app de
// reminders.ts, que solo disparan con la app abierta). Esto SÍ avisa con la app
// cerrada, pero requiere el proyecto nativo generado (`cap add android`) +
// permiso de notificaciones del usuario.
//
// PENDIENTE para activarlo (cuando exista Android/iOS):
//   1) En App.tsx, detrás de IS_NATIVE, llamar requestNotificationPermission()
//      una vez y syncReminders(items) en vez de (o además de) useReminders.
//   2) Android 13+: el permiso POST_NOTIFICATIONS lo pide requestPermissions().
//   3) Opcional: cancelar las notis viejas antes de reprogramar para no duplicar.
// ───────────────────────────────────────────────────────────────────────────

export async function requestNotificationPermission(): Promise<boolean> {
  if (!IS_NATIVE) return false;
  try {
    const res = await LocalNotifications.requestPermissions();
    return res.display === 'granted';
  } catch {
    return false;
  }
}

function appliesToday(it: Item): boolean {
  const now = new Date();
  if (it.days && it.days.length > 0) return it.days.includes(now.getDay() as Weekday);
  return new Date(it.createdAt).toDateString() === now.toDateString();
}

function atToday(hm: string): Date {
  const [h, m] = hm.split(':').map((n) => parseInt(n, 10));
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}

// LocalNotifications usa ids enteros; derivamos uno estable del uuid del item.
function numericId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h) || 1;
}

// Programa una notificación por cada item de HOY con hora de aviso futura.
export async function syncReminders(items: Item[]): Promise<void> {
  if (!IS_NATIVE) return;
  const now = Date.now();
  const due = items.filter(
    (it) =>
      !it.archived &&
      it.reminderTime &&
      appliesToday(it) &&
      atToday(it.reminderTime).getTime() > now,
  );
  if (due.length === 0) return;
  try {
    await LocalNotifications.schedule({
      notifications: due.map((it) => ({
        id: numericId(it.id),
        title: i18n.t('general.recordatorioTitulo'),
        body: stripTags(it.text) || it.text,
        schedule: { at: atToday(it.reminderTime!) },
      })),
    });
  } catch {
    /* ignore */
  }
}
