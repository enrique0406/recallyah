import { create } from "zustand";
import { isCornerCategory, messengerFor } from "./messengers";
import { resolveCopy } from "./resolve";
import type { GeckoNotification, ResolvedToast } from "./types";

// Cola de toasts del gecko. Desacoplada de React: se puede disparar desde
// cualquier módulo con showGecko(...). El <GeckoToaster> monta el render y
// maneja los timers de salida.
//
// A diferencia del web no hay preferencia de sonido: el chirrido usa Web Audio
// y no se portó. `sound` queda en false (que es el default del web igual).

// Se acumulan (la más nueva abajo) en vez de reemplazarse; las que llegan juntas
// entran escalonadas para no pegarse unas con otras.
const MAX_VISIBLE = 5;
const STAGGER_S = 0.22;

let idCounter = 0;
let lastShowAt = 0;
let lastDelay = 0;

interface GeckoToastState {
  toasts: ResolvedToast[];
  show: (n: GeckoNotification) => number;
  beginLeave: (id: number) => void;
  remove: (id: number) => void;
}

export const useGeckoToasts = create<GeckoToastState>((set) => ({
  toasts: [],

  show: (n) => {
    const copy = resolveCopy(n.category, n.i18nKey, n.params, n.characterId ?? "default");
    const id = ++idCounter;
    const now = Date.now();
    const delay = now - lastShowAt < 1200 ? lastDelay + STAGGER_S : 0;
    lastShowAt = now;
    lastDelay = delay;
    const toast: ResolvedToast = {
      id,
      eventId: n.id,
      category: n.category,
      messenger: messengerFor(n.category),
      title: copy.title,
      body: copy.body,
      tag: copy.tag,
      corner: isCornerCategory(n.category),
      sound: false,
      delay,
      leaving: false,
    };
    set((s) => ({ toasts: [...s.toasts, toast].slice(-MAX_VISIBLE) }));
    return id;
  },

  beginLeave: (id) =>
    set((s) => ({
      toasts: s.toasts.map((t) => (t.id === id ? { ...t, leaving: true } : t)),
    })),

  remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** Entrada pública desde cualquier parte (no-React friendly). */
export function showGecko(n: GeckoNotification): number {
  return useGeckoToasts.getState().show(n);
}
