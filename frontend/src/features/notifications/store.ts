import { create } from 'zustand';
import { messengerFor, isCornerCategory } from './messengers';
import { resolveCopy } from './resolve';
import type { GeckoNotification, ResolvedToast } from './types';

// Cola de toasts del gecko + preferencia de sonido. Decoupleado de React: se
// puede disparar desde cualquier módulo con showGecko(...) (singleton zustand).
// El <GeckoToaster> monta el render y maneja los timers de auto-cierre.

const SOUND_KEY = 'recallyah:gecko-sound';
const MAX_VISIBLE = 3;

let idCounter = 0;

function loadSoundPref(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) === '1';
  } catch {
    return false;
  }
}

interface GeckoToastState {
  toasts: ResolvedToast[];
  soundOn: boolean;
  show: (n: GeckoNotification, opts?: { sound?: boolean }) => number;
  beginLeave: (id: number) => void;
  remove: (id: number) => void;
  setSound: (on: boolean) => void;
}

export const useGeckoToasts = create<GeckoToastState>((set, get) => ({
  toasts: [],
  soundOn: loadSoundPref(),

  show: (n, opts = {}) => {
    const copy = resolveCopy(n.category, n.i18nKey, n.params, n.characterId ?? 'default');
    const id = ++idCounter;
    const soundOn = get().soundOn;
    const toast: ResolvedToast = {
      id,
      eventId: n.id,
      category: n.category,
      messenger: messengerFor(n.category),
      title: copy.title,
      body: copy.body,
      tag: copy.tag,
      corner: isCornerCategory(n.category),
      sound: soundOn && opts.sound !== false,
      delay: 0,
      leaving: false,
    };
    set((s) => ({ toasts: [...s.toasts, toast].slice(-MAX_VISIBLE) }));
    return id;
  },

  beginLeave: (id) =>
    set((s) => ({ toasts: s.toasts.map((t) => (t.id === id ? { ...t, leaving: true } : t)) })),

  remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setSound: (on) => {
    try {
      localStorage.setItem(SOUND_KEY, on ? '1' : '0');
    } catch {
      /* ignore */
    }
    set({ soundOn: on });
  },
}));

// Entrada pública desde cualquier parte (no-React friendly).
export function showGecko(n: GeckoNotification, opts?: { sound?: boolean }): number {
  return useGeckoToasts.getState().show(n, opts);
}
