import { apiFetch } from '@/data/http';
import type { GeckoNotification } from './types';

// Puente con el motor backend (sin push todavía): al abrir la app se piden las
// notificaciones pendientes y se marca "abierta" cuando el usuario la toca.
// Todo es best-effort: si el endpoint aún no existe o falla, no rompe la UI.

// forceSlot (solo dev): pide al backend que compute ese slot ignorando la hora.
export async function fetchPendingNotifications(
  forceSlot?: 'morning' | 'evening' | 'weekly',
): Promise<GeckoNotification[]> {
  const path = forceSlot
    ? `/notifications/pending?slot=${forceSlot}&force=1`
    : '/notifications/pending';
  try {
    const res = await apiFetch<{ notifications?: GeckoNotification[] }>(path, {
      silent401: true,
    });
    return res?.notifications ?? [];
  } catch {
    return [];
  }
}

export async function markNotificationOpened(eventId: string): Promise<void> {
  try {
    await apiFetch(`/notifications/${eventId}/opened`, { method: 'POST', silent401: true });
  } catch {
    /* ignore */
  }
}
