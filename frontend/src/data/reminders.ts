import { useEffect } from 'react';
import type { Item, Weekday } from '@/domain/types';
import { stripTags } from '@/domain/tags';
import i18n from '@/i18n/appI18n';

// Recordatorios en-app (best-effort): mientras la pestaña esté abierta,
// programamos una notificación del navegador para cada evento de HOY que tenga
// `reminderTime` y cuya hora todavía no haya pasado. No hay push del servidor:
// los avisos solo se disparan con la app abierta.

// ¿El item aplica HOY? Recurrente si su weekday está en `days`; de fecha fija si
// se creó hoy.
function appliesToday(it: Item): boolean {
  const now = new Date();
  if (it.days && it.days.length > 0) return it.days.includes(now.getDay() as Weekday);
  return new Date(it.createdAt).toDateString() === now.toDateString();
}

// ms desde ahora hasta "HH:mm" de hoy (negativo si ya pasó).
function msUntil(hm: string): number {
  const [h, m] = hm.split(':').map((n) => parseInt(n, 10));
  const target = new Date();
  target.setHours(h, m, 0, 0);
  return target.getTime() - Date.now();
}

export function useReminders(items: Item[]): void {
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    // No pedimos permiso de notificaciones (menos permisos): solo avisamos si el
    // usuario YA lo concedió desde el navegador. Si no, los recordatorios no
    // disparan notificación del sistema.
    if (Notification.permission !== 'granted') return;

    const due = items.filter(
      (it) => !it.archived && it.reminderTime && appliesToday(it) && msUntil(it.reminderTime!) > 0,
    );
    if (due.length === 0) return;

    const timers = due.map((it) =>
      window.setTimeout(() => {
        if (Notification.permission !== 'granted') return;
        try {
          new Notification(i18n.t('general.recordatorioTitulo'), {
            body: stripTags(it.text) || it.text,
            tag: `reminder-${it.id}`,
          });
        } catch {
          /* algunos navegadores requieren SW para Notification: lo ignoramos */
        }
      }, msUntil(it.reminderTime!)),
    );

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [items]);
}
