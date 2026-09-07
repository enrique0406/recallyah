import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import * as SecureStore from "expo-secure-store";
import { fetchPendingNotifications } from "./api";
import { demoPlan, forcedSlot } from "./dev";
import { showGecko, useGeckoToasts } from "./store";
import type { GeckoNotification } from "./types";

// Al abrir la app se piden las notificaciones pendientes y se muestran como
// toasts. Además hace POLLING cada 3 min mientras la app está en primer plano,
// así aparecen solas al llegar la hora del slot sin reabrir.
//
// El push nativo (expo-push-tokens) es tema aparte: esto es solo el feed in-app.
const POLL_MS = 180000; // 3 min
const MAX_PER_PULL = 3;
const STAGGER_MS = 600;

// Demo: pausa antes del primer toast y entre uno y el siguiente (el anterior ya
// terminó su animación de salida cuando se lo quita de la cola).
const DEMO_FIRST_MS = 1200;
const DEMO_GAP_MS = 250;

// Ids ya mostrados: evita duplicar entre pulls. Vive a nivel de módulo (sobrevive
// a los remontajes del layout raíz) Y se persiste en SecureStore: si no, tras
// cerrar y reabrir la app el mismo evento no abierto volvía a salir de toast en
// cada arranque hasta que el usuario lo tocara. El backend ya no lo re-sirve si
// se descartó (swipe → /dismissed), pero esto cubre el caso de "lo vi y salí".
const SHOWN_KEY = "recallyah.gecko-shown";
const SHOWN_CAP = 200; // ids uuid; ~7 KB a tope
const shown = new Set<string>();
let shownLoaded = false;

async function loadShown(): Promise<void> {
  if (shownLoaded) return;
  shownLoaded = true;
  try {
    const raw = await SecureStore.getItemAsync(SHOWN_KEY);
    if (raw) for (const id of JSON.parse(raw) as string[]) shown.add(id);
  } catch {
    /* arranca vacío: como mucho se repite un toast, no rompe nada */
  }
}

function persistShown(): void {
  try {
    void SecureStore.setItemAsync(
      SHOWN_KEY,
      JSON.stringify([...shown].slice(-SHOWN_CAP)),
    );
  } catch {
    /* no vale la pena romper el feed por esto */
  }
}

function showNew(list: GeckoNotification[], timers: Set<ReturnType<typeof setTimeout>>): void {
  const fresh = list.filter((n) => n.id && !shown.has(n.id)).slice(0, MAX_PER_PULL);
  if (fresh.length === 0) return;
  fresh.forEach((n, i) => {
    if (n.id) shown.add(n.id);
    const t = setTimeout(() => {
      timers.delete(t);
      showGecko(n);
    }, i * STAGGER_MS);
    timers.add(t);
  });
  persistShown();
}

export function useGeckoFeed(enabled: boolean): void {
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    if (!enabled) return;

    const staggerTimers = timers.current;

    // Solo dev: recorre muestras para revisar los diseños sin que el motor tenga
    // que emitir (ver dev.ts). Mientras dura la demo NO se consulta el backend,
    // así ninguna notificación real se mezcla con el recorrido.
    const plan = demoPlan();
    if (plan) {
      let next = 0;
      const showNext = () => {
        if (next < plan.length) showGecko(plan[next++]);
      };

      const first = setTimeout(() => {
        staggerTimers.delete(first);
        showNext();
      }, DEMO_FIRST_MS);
      staggerTimers.add(first);

      // La cola queda vacía cuando el usuario descarta el toast (al tocarlo o al
      // cambiar de pantalla) y termina su animación de salida. Ahí entra el
      // siguiente. Sin auto-avance: el ritmo lo pone quien está mirando.
      const unsubscribe = useGeckoToasts.subscribe((state, prev) => {
        if (prev.toasts.length === 0 || state.toasts.length > 0) return;
        const t = setTimeout(() => {
          staggerTimers.delete(t);
          showNext();
        }, DEMO_GAP_MS);
        staggerTimers.add(t);
      });

      return () => {
        unsubscribe();
        staggerTimers.forEach(clearTimeout);
        staggerTimers.clear();
      };
    }

    // En dev se puede forzar el slot para que el motor compute sin esperar la
    // hora; en producción `forcedSlot()` siempre es undefined.
    const slot = forcedSlot();
    // Guardia anti-concurrencia: el montaje, el listener de AppState y el
    // intervalo pueden disparar `pull()` casi a la vez. Sin esto, dos GET
    // /notifications/pending simultáneos hacían que el backend computara el slot
    // dos veces y creara dos eventos iguales → toast duplicado.
    let pulling = false;
    const pull = () => {
      if (pulling) return;
      pulling = true;
      void fetchPendingNotifications(slot)
        .then((list) => showNew(list, staggerTimers))
        .finally(() => {
          pulling = false;
        });
    };

    // El primer pull espera a que carguen los ids ya vistos, para no re-toastear
    // algo que el usuario ya vio en una sesión anterior.
    void loadShown().then(pull);
    const interval = setInterval(pull, POLL_MS);

    // En móvil la app se suspende: al volver del background pedimos de nuevo,
    // porque el intervalo no corre (o corre desfasado) mientras está dormida.
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") pull();
    });

    return () => {
      clearInterval(interval);
      sub.remove();
      staggerTimers.forEach(clearTimeout);
      staggerTimers.clear();
    };
  }, [enabled]);
}
