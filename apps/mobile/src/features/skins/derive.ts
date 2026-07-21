import type { Skin, SkinRoles, Stop } from "./types";

// Motor de derivación de color. La regla dura del sistema: en los skins tintables
// SOLO rota el matiz; la saturación y la luminosidad de cada stop son fijas. Eso
// es lo que mantiene el contraste constante en todas las variantes de color.

// ⚠️ RN NO parsea la sintaxis CSS4 `hsl(H S% L% / A)` (espacios/slash). Sí parsea
// `hsla(h, s%, l%, a)` con COMAS. El doc está en CSS web; acá emitimos hsla-coma.
export function hsl(baseHue: number, c: Stop): string {
  const h = (baseHue + c.dh + 360) % 360;
  const a = c.a != null ? c.a : 1;
  return `hsla(${Math.round(h)}, ${c.s}%, ${c.l}%, ${a})`;
}

// Ángulo de gradiente CSS (0deg = hacia arriba, horario) → puntos start/end de
// expo-linear-gradient (espacio 0–1, origen arriba-izquierda). Aproximación por
// el centro: suficiente para el gradiente de una tarjeta (no necesita exactitud
// de esquina).
export function angleToGradient(deg: number): {
  start: { x: number; y: number };
  end: { x: number; y: number };
} {
  const a = (deg % 360) * (Math.PI / 180);
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  return {
    start: { x: 0.5 - dx / 2, y: 0.5 - dy / 2 },
    end: { x: 0.5 + dx / 2, y: 0.5 + dy / 2 },
  };
}

/** Matiz (0–359) de un hex. Es el que los skins tintables rotan como base. */
export function hueOf(hex: string): number {
  const s = hex.replace("#", "");
  const r = parseInt(s.slice(0, 2), 16) / 255;
  const g = parseInt(s.slice(2, 4), 16) / 255;
  const b = parseInt(s.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  return Math.round(h < 0 ? h + 360 : h);
}

/** Roles de color legibles (texto/label/barra) de un skin para un matiz dado. */
export function resolveRoles(skin: Skin, hue: number): SkinRoles {
  if (skin.kind === "tintable") {
    const s = skin.stops;
    return {
      text: hsl(hue, s.text),
      label: hsl(hue, s.label),
      bar: hsl(hue, s.bar ?? s.label),
    };
  }
  const p = skin.palette;
  return {
    text: p.text,
    label: p.label ?? p.text,
    bar: p.bar ?? p.label ?? p.text,
    textShadow: p.textShadow,
  };
}

/** Color de fondo DOMINANTE (para el chequeo de contraste del texto). */
export function dominantBg(skin: Skin, hue: number): string {
  if (skin.kind === "tintable") {
    const s = skin.stops;
    // El fondo "principal" de cada tintable (donde se apoya el texto).
    const key = s.paper ? "paper" : s.fondo ? "fondo" : "bg";
    const stop = s[key] ?? Object.values(s)[0];
    return hsl(hue, stop);
  }
  return skin.palette.bg ?? Object.values(skin.palette)[0];
}

// --- Contraste (WCAG) — para el test que valida ≥4.5:1 texto/fondo ------------

function hslaToRgb(h: number, s: number, l: number): [number, number, number] {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const f = (n: number) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

/** Parsea `hsla(h, s%, l%, a)`, `#rgb`, `#rrggbb` o `rgba(...)` a [r,g,b]. */
export function parseRgb(color: string): [number, number, number] {
  const hslaM = color.match(/hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%/i);
  if (hslaM) return hslaToRgb(parseFloat(hslaM[1]), parseFloat(hslaM[2]), parseFloat(hslaM[3]));

  const rgbM = color.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgbM) return [+rgbM[1], +rgbM[2], +rgbM[3]];

  let hex = color.replace("#", "").trim();
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relLuminance([r, g, b]: [number, number, number]): number {
  const f = (v: number) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** Ratio de contraste WCAG entre dos colores (1–21). */
export function contrastRatio(a: string, b: string): number {
  const la = relLuminance(parseRgb(a));
  const lb = relLuminance(parseRgb(b));
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}
