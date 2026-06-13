import { apiFetch } from '@/data/http';

// Registro de Web Push (PWA). Registra un service worker dedicado (/push-sw.js)
// en su propio scope, pide permiso tras un gesto del usuario, se suscribe con la
// clave VAPID del backend y manda la suscripción para que el cron pueda enviar.
const SW_URL = '/push-sw.js';
const SW_SCOPE = '/push/';

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(normalized);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function supported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

async function waitActive(reg: ServiceWorkerRegistration): Promise<void> {
  if (reg.active) return;
  const sw = reg.installing ?? reg.waiting;
  if (!sw) return;
  await new Promise<void>((resolve) => {
    sw.addEventListener('statechange', () => {
      if (sw.state === 'activated') resolve();
    });
  });
}

async function getVapidKey(): Promise<string | null> {
  try {
    const r = await apiFetch<{ key?: string }>('/notifications/vapid-public-key', {
      silent401: true,
    });
    return r?.key || null;
  } catch {
    return null;
  }
}

// Suscribe ya (asume permiso 'granted') y manda la suscripción al backend.
async function subscribeNow(): Promise<void> {
  if (!supported() || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE });
  await waitActive(reg);
  const key = await getVapidKey();
  if (!key) return;
  const existing = await reg.pushManager.getSubscription();
  const sub =
    existing ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key) as BufferSource,
    }));
  const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return;
  await apiFetch('/notifications/subscribe', {
    method: 'POST',
    body: { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } },
    silent401: true,
  });
}

// Dev: pide al backend que mande un push de prueba a este usuario.
export async function testPush(): Promise<void> {
  try {
    const r = await apiFetch<{ ok?: boolean; subscriptions?: number }>('/notifications/test-push', {
      method: 'POST',
      silent401: true,
    });
    // eslint-disable-next-line no-console
    console.info('[geckoPush] test enviado. suscripciones:', r?.subscriptions ?? 0);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('[geckoPush] test falló:', e);
  }
}

// Punto de entrada: si ya hay permiso, suscribe; si no, espera el primer gesto
// del usuario para pedirlo (requisito de los navegadores) y luego suscribe.
let armed = false;
export function ensurePushSubscribed(): void {
  if (!supported() || armed) return;
  armed = true;
  if (Notification.permission === 'granted') {
    void subscribeNow().catch(() => undefined);
    return;
  }
  if (Notification.permission === 'denied') return;
  const onGesture = () => {
    void Notification.requestPermission()
      .then((perm) => {
        if (perm === 'granted') return subscribeNow();
      })
      .catch(() => undefined);
  };
  window.addEventListener('pointerdown', onGesture, { once: true });
}
