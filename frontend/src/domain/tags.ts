// Hashtags con color. Cada tag tiene un color elegible de una paleta fija
// (derivada de los tokens de la app). El color PERTENECE al tag y es la
// fuente de verdad del store de tags (useTags, server-backed); estos helpers
// solo describen la paleta y derivan tonos a partir de un color ya resuelto.

export interface TagColor {
  value: string;
  rgb: string;
}

// Paleta fija (5) — PLAN GRATIS. Pasteles tipo helado/gelato, un tono por
// familia para que sean bien distinguibles: fresa, menta, durazno, cielo,
// lavanda. El orden importa: el store asigna "el primer color libre" en esta
// secuencia. (Plan PRO: ampliar esta lista para más tags/colores.)
// Paleta variada de pasteles para los tags. El cupo de tags sigue siendo 5,
// pero hay muchos colores para elegir (un color por tag, único).
export const TAG_PALETTE: TagColor[] = [
  { value: '#f4a6b6', rgb: '244,166,182' }, // fresa
  { value: '#f59e8e', rgb: '245,158,142' }, // coral
  { value: '#f7c293', rgb: '247,194,147' }, // durazno
  { value: '#f3d27a', rgb: '243,210,122' }, // amarillo
  { value: '#a8e0a0', rgb: '168,224,160' }, // verde
  { value: '#9fd9bf', rgb: '159,217,191' }, // menta
  { value: '#8fd9d0', rgb: '143,217,208' }, // turquesa
  { value: '#a8cdf0', rgb: '168,205,240' }, // cielo
  { value: '#93b4f0', rgb: '147,180,240' }, // azul
  { value: '#c4b3ee', rgb: '196,179,238' }, // lavanda
  { value: '#f0a6dd', rgb: '240,166,221' }, // rosa
  { value: '#cdd2dc', rgb: '205,210,220' }, // gris
];

// Texto legible para un chip pastel: el mismo tono, oscurecido ~55%.
export function tagInk(rgb: string): string {
  const [r, g, b] = rgb.split(',').map(Number);
  const f = 0.45;
  return `rgb(${Math.round(r * f)}, ${Math.round(g * f)}, ${Math.round(b * f)})`;
}

// "239,68,68" a partir de "#ef4444".
export function rgbOf(hex: string): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `${r},${g},${b}`;
}

// Devuelve {value, rgb} de un hex, reutilizando la paleta si coincide.
export function toTagColor(value: string): TagColor {
  return TAG_PALETTE.find((p) => p.value === value) ?? { value, rgb: rgbOf(value) };
}

// Extrae #hashtags del texto (sin el #), en minúsculas.
export function extractTags(text: string): string[] {
  const out = new Set<string>();
  const matches = text.match(/(^|\s)#([\p{L}\d_-]+)/gu);
  if (matches) for (const m of matches) out.add(m.trim().replace(/^#/, '').toLowerCase());
  return [...out];
}

// Texto a mostrar sin los #hashtags (ya se ven como chips). Colapsa espacios.
export function stripTags(text: string): string {
  return text
    .replace(/(^|\s)#[\p{L}\d_-]+/gu, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
