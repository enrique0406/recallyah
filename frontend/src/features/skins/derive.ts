import type { Skin, SkinRoles, Stop } from './types';

// Motor de derivación de color. Portado de apps/mobile/src/features/skins/derive.ts.
// La regla dura del sistema: en los skins tintables SOLO rota el matiz; la
// saturación y la luminosidad de cada stop son fijas. Eso es lo que mantiene el
// contraste constante en todas las variantes de color.

// hsla con COMAS: lo parsean tanto RN como el navegador. (En móvil era una
// restricción de RN; en web da igual, pero mantenemos el mismo formato para que
// derive quede en espejo exacto con el del móvil.)
export function hsl(baseHue: number, c: Stop): string {
  const h = (baseHue + c.dh + 360) % 360;
  const a = c.a != null ? c.a : 1;
  return `hsla(${Math.round(h)}, ${c.s}%, ${c.l}%, ${a})`;
}

// Ángulo de gradiente CSS (0deg = hacia arriba, horario) → puntos start/end en
// espacio 0–1 (origen arriba-izquierda). Sirven directo como x1/y1/x2/y2 de un
// <linearGradient> SVG con gradientUnits por defecto (objectBoundingBox).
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
  const s = hex.replace('#', '');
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
  if (skin.kind === 'tintable') {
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
