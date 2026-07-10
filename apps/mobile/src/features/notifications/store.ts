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

const MAX_VISIBLE = 3;

let idCounter = 0;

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
      delay: 0,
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
