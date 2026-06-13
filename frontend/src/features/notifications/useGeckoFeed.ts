import { useEffect } from 'react';
import { fetchPendingNotifications } from './api';
import { showGecko } from './store';
import { ensurePushSubscribed, testPush } from './push';
import type { GeckoNotification } from './types';

// Al abrir la app: registra Web Push (para que el cron envíe aunque esté cerrada)
// y muestra las notificaciones pendientes como toasts. Además hace POLLING cada
// pocos minutos mientras la pestaña está abierta, así aparecen solas al llegar
// la hora del slot sin recargar.
const POLL_MS = 180000; // 3 min
let initialized = false;
const shown = new Set<string>(); // ids ya mostrados (evita duplicar entre polls)

function showNew(list: GeckoNotification[]): void {
  const fresh = list.filter((n) => n.id && !shown.has(n.id)).slice(0, 3);
  fresh.forEach((n, i) => {
    if (n.id) shown.add(n.id);
    setTimeout(() => showGecko(n), i * 600);
  });
}

// Helpers de desarrollo en window (idempotentes; se registran aunque el pull ya
// se haya hecho). geckoReal = motor real; geckoDemo = demo visual sin backend.
function registerDevHelpers(): void {
  if (!import.meta.env.DEV) return;
  const w = window as unknown as {
    geckoReal?: (s?: 'morning' | 'evening' | 'weekly') => void;
    geckoDemo?: (c?: string) => void;
    geckoPushTest?: () => void;
  };
  w.geckoPushTest = () => {
    void testPush();
  };
  w.geckoReal = (slot = 'morning') => {
    void fetchPendingNotifications(slot).then((list) => {
      if (list.length === 0) {
        // eslint-disable-next-line no-console
        console.info(`[geckoReal] el motor no produjo nada para slot="${slot}" (revisá reglas: racha, hábitos de hoy, etc.)`);
      }
      list.forEach((n, i) => setTimeout(() => showGecko(n), i * 600));
    });
  };
  w.geckoDemo = (category = 'milestone') => {
    const samples: Record<string, GeckoNotification> = {
      morning: { category: 'morning', i18nKey: 'notifications.morning.v1', params: { total: 4, streak: 6, habit: 'estirar' } },
      streak_saver: { category: 'streak_saver', i18nKey: 'notifications.streak_saver.v1', params: { streak: 12, habit: 'leer', done: 2, total: 3 } },
      milestone: { category: 'milestone', i18nKey: 'notifications.milestone.d7', params: {} },
      weekly: { category: 'weekly', i18nKey: 'notifications.weekly.high', params: { done: 18, total: 21 } },
      evolution: { category: 'evolution', i18nKey: 'notifications.evolution.v2', params: { points: 12, phase: 2 } },
      winback: { category: 'winback', i18nKey: 'notifications.winback.d3', params: { phase: 'Ninja' } },
      skin_teaser: { category: 'skin_teaser', i18nKey: 'notifications.skin_teaser.v1', params: { days: 2, skin: 'astronauta' } },
      skin_unlock: { category: 'skin_unlock', i18nKey: 'notifications.skin_unlock.v1', params: { skin: 'astronauta' } },
    };
    showGecko(samples[category] ?? samples.milestone);
  };
}

export function useGeckoFeed(enabled: boolean): void {
  useEffect(() => {
    registerDevHelpers();
    if (!enabled) return;

    // Suscribe a Web Push (idempotente; pide permiso tras el primer gesto).
    ensurePushSubscribed();

    // Primer pull (una vez por carga) + polling mientras la pestaña vive.
    if (!initialized) {
      initialized = true;
      void fetchPendingNotifications().then(showNew);
    }
    const id = window.setInterval(() => {
      void fetchPendingNotifications().then(showNew);
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [enabled]);
}
