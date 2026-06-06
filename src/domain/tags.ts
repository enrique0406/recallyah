// Hashtags con color. Cada tag tiene un color elegible de una paleta fija
// (derivada de los tokens de la app). El color se guarda GLOBALMENTE por
// nombre de tag (ver data/tagColors). Si un tag no tiene color asignado,
// se usa uno estable derivado de su nombre (fallback determinista).

export interface TagColor {
  value: string;
  rgb: string;
}

// Paleta fija (8). Pasteles tipo helado/gelato (claros y cremosos): fresa,
// menta, durazno, lavanda, cielo, limón, turquesa y uva.
export const TAG_PALETTE: TagColor[] = [
  { value: '#f4a6b6', rgb: '244,166,182' }, // fresa
  { value: '#9fd9bf', rgb: '159,217,191' }, // menta
  { value: '#f7c293', rgb: '247,194,147' }, // durazno
  { value: '#c4b3ee', rgb: '196,179,238' }, // lavanda
  { value: '#a8cdf0', rgb: '168,205,240' }, // cielo
  { value: '#f1de92', rgb: '241,222,146' }, // limón
  { value: '#95dcd2', rgb: '149,220,210' }, // turquesa
  { value: '#d6abe6', rgb: '214,171,230' }, // uva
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

// Color de respaldo estable a partir del nombre (cuando no se eligió uno).
export function tagColor(tag: string): TagColor {
  let h = 2166136261;
  const s = tag.toLowerCase();
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return TAG_PALETTE[(h >>> 0) % TAG_PALETTE.length];
}

// Devuelve {value, rgb} de un hex, reutilizando la paleta si coincide.
export function toTagColor(value: string): TagColor {
  return TAG_PALETTE.find((p) => p.value === value) ?? { value, rgb: rgbOf(value) };
}

// Resuelve el color de un tag dado el mapa global (o el fallback determinista).
// Función pura: úsala con el estado del store para que la UI sea reactiva.
export function resolveTagColor(colors: Record<string, string>, tag: string): TagColor {
  const v = colors[tag.toLowerCase()];
  return v ? toTagColor(v) : tagColor(tag);
}

// Extrae #hashtags del texto (sin el #), en minúsculas.
export function extractTags(text: string): string[] {
  const out = new Set<string>();
  const matches = text.match(/(^|\s)#([\p{L}\d_-]+)/gu);
  if (matches) for (const m of matches) out.add(m.trim().replace(/^#/, '').toLowerCase());
  return [...out];
}
