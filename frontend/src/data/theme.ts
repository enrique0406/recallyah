import { create } from 'zustand';
import { useEffect, useState } from 'react';
import type { Gender } from '@/domain/types';

// Sistema de tema: modo (claro/oscuro/sistema) + color de acento + perfil.
// Setea data-theme en <html> y variables --accent* inline (override de los tokens).

export type ThemeMode = 'light' | 'dark' | 'system';

export interface Accent {
  id: string;
  name: string;
  value: string;
  rgb: string;
}

// Paleta de acentos (de la paleta de Recallyah + algunos extra).
export const ACCENTS: Accent[] = [
  { id: 'azul', name: 'Azul', value: '#22334a', rgb: '34,51,74' },
  { id: 'violeta', name: 'Violeta', value: '#5b5bd6', rgb: '91,91,214' },
  { id: 'rojo', name: 'Rojo', value: '#ef4444', rgb: '239,68,68' },
  { id: 'verde', name: 'Verde', value: '#22c55e', rgb: '34,197,94' },
  { id: 'naranja', name: 'Naranja', value: '#f59e42', rgb: '245,158,66' },
  { id: 'morado', name: 'Morado', value: '#7c3aed', rgb: '124,58,237' },
  { id: 'turquesa', name: 'Turquesa', value: '#14b8a6', rgb: '20,184,166' },
  { id: 'rosa', name: 'Rosa', value: '#ec4899', rgb: '236,72,153' },
  { id: 'amarillo', name: 'Amarillo', value: '#eab308', rgb: '234,179,8' },
  { id: 'gris', name: 'Gris', value: '#64748b', rgb: '100,116,139' },
];

const KEY = 'recallyah:theme';

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}
function toHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}
function darken(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  return toHex(r * (1 - amt), g * (1 - amt), b * (1 - amt));
}
function lighten(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  return toHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
}
function isLight(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.72; // ej. amarillo
}
function systemDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyVars(accent: Accent, mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', mode);

  const dark = mode === 'dark' || (mode === 'system' && systemDark());

  // En oscuro el navy por defecto se ve "azul marino"; lo cambiamos por un
  // grafito claramente distinto del fondo (#18191c), del relleno de chips
  // (--surface-2 #23272f) Y del borde --line (#444), para que el estado activo
  // (ej. el check lleno) se note: debe ser MÁS CLARO que el aro, no más oscuro.
  const value = dark && accent.id === 'azul' ? '#565a66' : accent.value;
  const [r, g, b] = hexToRgb(value);
  const rgb = `${r}, ${g}, ${b}`;

  const s = root.style;
  // Controles nativos (input time/date, select) siguen el modo claro/oscuro.
  s.setProperty('color-scheme', dark ? 'dark' : 'light');
  s.setProperty('--accent', value);
  s.setProperty('--accent-hover', darken(value, 0.12));
  s.setProperty('--on-accent', isLight(value) ? '#22334a' : '#ffffff');
  if (dark) {
    s.setProperty('--accent-text', lighten(value, 0.55));
    s.setProperty('--accent-soft', `rgba(${rgb}, 0.22)`);
  } else {
    s.setProperty('--accent-text', value);
    s.setProperty('--accent-soft', `rgba(${rgb}, 0.12)`);
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#18191c' : value);
}

interface ThemeState {
  accentId: string;
  mode: ThemeMode;
  name: string;
  gender: Gender | null;
  init: () => void;
  setAccent: (id: string) => void;
  setMode: (m: ThemeMode) => void;
  setName: (n: string) => void;
  setGender: (g: Gender | null) => void;
}

function persist(s: { accentId: string; mode: ThemeMode; name: string; gender: Gender | null }) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
function apply(accentId: string, mode: ThemeMode) {
  applyVars(ACCENTS.find((a) => a.id === accentId) ?? ACCENTS[0], mode);
}

export const useTheme = create<ThemeState>((set, get) => ({
  accentId: 'azul',
  mode: 'system',
  name: '',
  gender: null,
  init: () => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw);
        set({
          accentId: p.accentId ?? 'azul',
          mode: p.mode ?? 'system',
          name: p.name ?? '',
          gender: p.gender ?? null,
        });
      }
    } catch {
      /* ignore */
    }
    apply(get().accentId, get().mode);
    window
      .matchMedia('(prefers-color-scheme: dark)')
      .addEventListener('change', () => {
        if (get().mode === 'system') apply(get().accentId, 'system');
      });
  },
  setAccent: (id) => {
    set({ accentId: id });
    apply(id, get().mode);
    persist(get());
  },
  setMode: (m) => {
    set({ mode: m });
    apply(get().accentId, m);
    persist(get());
  },
  setName: (n) => {
    set({ name: n });
    persist(get());
  },
  setGender: (g) => {
    set({ gender: g });
    persist(get());
  },
}));

// Hook reactivo: ¿el tema EFECTIVO es oscuro? (resuelve 'system' contra el SO
// y se actualiza si cambia el modo o la preferencia del sistema). Útil para
// elegir los sprites claro/oscuro del gecko.
export function useIsDark(): boolean {
  const mode = useTheme((s) => s.mode);
  const [sysDark, setSysDark] = useState<boolean>(() => systemDark());
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSysDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return mode === 'dark' || (mode === 'system' && sysDark);
}
