import { api } from "../../lib/api";
import type { GeckoNotification } from "./types";

// Puente con el motor backend. Todo es best-effort: si el endpoint falla o el
// usuario no está autenticado, no rompe la UI (devuelve lista vacía).

/** forceSlot (solo dev): pide al backend que compute ese slot ignorando la hora. */
export async function fetchPendingNotifications(
  forceSlot?: "morning" | "evening" | "weekly",
): Promise<GeckoNotification[]> {
  const path = forceSlot
    ? `/notifications/pending?slot=${forceSlot}&force=1`
    : "/notifications/pending";
  try {
    const res = await api.request<{ notifications?: GeckoNotification[] }>(path, {
      silent401: true,
    });
    return res?.notifications ?? [];
  } catch {
    return [];
  }
}

export async function markNotificationOpened(eventId: string): Promise<void> {
  try {
    await api.request(`/notifications/${eventId}/opened`, {
      method: "POST",
      silent401: true,
    });
  } catch {
    /* ignore */
  }
}

// El usuario descartó el toast con un swipe (lo vio, no lo abrió). No cuenta como
// open para el CTR, pero el backend lo marca como superado para que no vuelva a
// aparecer en el próximo poll ni en el próximo arranque.
export async function markNotificationDismissed(eventId: string): Promise<void> {
  try {
    await api.request(`/notifications/${eventId}/dismissed`, {
      method: "POST",
      silent401: true,
    });
  } catch {
    /* ignore */
  }
}
