// Hashtags con color. Cada tag tiene un color elegible de una paleta fija
// (derivada de los tokens de la app). El color PERTENECE al tag y es la
// fuente de verdad del store de tags (useTags, server-backed); estos helpers
// solo describen la paleta y derivan tonos a partir de un color ya resuelto.

// ⚠️ CATÁLOGO DE COLORES: fuente de verdad en el backend
// (`backend/src/core/domain/tag-catalog.ts`), espejado acá y en el móvil, con
// test anti-drift. Si tocás uno, tocá los tres.
//
// El hex es la IDENTIDAD del color (se guarda en tags.color, lo valida el DTO,
// es único en la DB). La textura es solo PRESENTACIÓN: si falta, se dibuja el
// color plano — que es lo que funciona hoy.

export type TagTexture = 'dots' | 'rings' | 'stripes' | 'confetti';

export interface TagColor {
  value: string;
  rgb: string;
  /** Familia, para la tienda y accesibilidad. Opcional: los tags viejos no lo traen. */
  name?: string;
  /** SKU que lo desbloquea. Ausente = gratis. */
  sku?: string;
  /** Ausente = color plano. */
  texture?: TagTexture;
}

// Los 12 GRATIS. El orden importa: el store asigna "el primer color libre" en
// esta secuencia.
export const BASE_COLORS: TagColor[] = [
  { value: '#f4a6b6', rgb: '244,166,182', name: 'fresa' },
  { value: '#f59e8e', rgb: '245,158,142', name: 'coral' },
  { value: '#f7c293', rgb: '247,194,147', name: 'durazno' },
  { value: '#f3d27a', rgb: '243,210,122', name: 'amarillo' },
  { value: '#a8e0a0', rgb: '168,224,160', name: 'verde' },
  { value: '#9fd9bf', rgb: '159,217,191', name: 'menta' },
  { value: '#8fd9d0', rgb: '143,217,208', name: 'turquesa' },
  { value: '#a8cdf0', rgb: '168,205,240', name: 'cielo' },
  { value: '#93b4f0', rgb: '147,180,240', name: 'azul' },
  { value: '#c4b3ee', rgb: '196,179,238', name: 'lavanda' },
  { value: '#f0a6dd', rgb: '240,166,221', name: 'rosa' },
  { value: '#cdd2dc', rgb: '205,210,220', name: 'gris' },
];

export const SKU_CONFETI = 'palette.confeti';
export const SKU_TIERRA = 'palette.tierra';
export const SKU_NOCHE = 'palette.noche';
export const SKU_RAYAS = 'palette.rayas';

// Colores COMPRABLES. Cada hex es único en todo el catálogo.
export const PAID_COLORS: TagColor[] = [
  { value: '#f6b4a8', rgb: '246,180,168', name: 'coral confeti', sku: SKU_CONFETI, texture: 'confetti' },
  { value: '#f7d7a1', rgb: '247,215,161', name: 'miel confeti', sku: SKU_CONFETI, texture: 'confetti' },
  { value: '#b6e3b0', rgb: '182,227,176', name: 'menta confeti', sku: SKU_CONFETI, texture: 'confetti' },
  { value: '#b3d4f5', rgb: '179,212,245', name: 'cielo confeti', sku: SKU_CONFETI, texture: 'confetti' },
  { value: '#d0c0f2', rgb: '208,192,242', name: 'lila confeti', sku: SKU_CONFETI, texture: 'confetti' },
  { value: '#f5b8e4', rgb: '245,184,228', name: 'rosa confeti', sku: SKU_CONFETI, texture: 'confetti' },

  { value: '#c9a68a', rgb: '201,166,138', name: 'arena', sku: SKU_TIERRA },
  { value: '#b98d78', rgb: '185,141,120', name: 'terracota', sku: SKU_TIERRA },
  { value: '#a3a380', rgb: '163,163,128', name: 'oliva', sku: SKU_TIERRA },
  { value: '#8fa89b', rgb: '143,168,155', name: 'salvia', sku: SKU_TIERRA },
  { value: '#b0a0b8', rgb: '176,160,184', name: 'malva', sku: SKU_TIERRA },
  { value: '#c4a5a0', rgb: '196,165,160', name: 'rosa viejo', sku: SKU_TIERRA },

  { value: '#7a9cc6', rgb: '122,156,198', name: 'acero', sku: SKU_NOCHE, texture: 'rings' },
  { value: '#8f86c9', rgb: '143,134,201', name: 'índigo', sku: SKU_NOCHE, texture: 'rings' },
  { value: '#6fae9f', rgb: '111,174,159', name: 'jade', sku: SKU_NOCHE, texture: 'rings' },
  { value: '#c58a9b', rgb: '197,138,155', name: 'vino', sku: SKU_NOCHE, texture: 'rings' },
  { value: '#a89268', rgb: '168,146,104', name: 'bronce', sku: SKU_NOCHE, texture: 'rings' },
  { value: '#7f9aa8', rgb: '127,154,168', name: 'pizarra', sku: SKU_NOCHE, texture: 'rings' },

  { value: '#f2a9a0', rgb: '242,169,160', name: 'ladrillo rayado', sku: SKU_RAYAS, texture: 'stripes' },
  { value: '#efc98c', rgb: '239,201,140', name: 'mostaza rayada', sku: SKU_RAYAS, texture: 'stripes' },
  { value: '#a5ddc8', rgb: '165,221,200', name: 'agua rayada', sku: SKU_RAYAS, texture: 'stripes' },
  { value: '#9fc4e8', rgb: '159,196,232', name: 'mar rayado', sku: SKU_RAYAS, texture: 'stripes' },
  { value: '#c9b6e0', rgb: '201,182,224', name: 'uva rayada', sku: SKU_RAYAS, texture: 'stripes' },
  { value: '#e8b0c8', rgb: '232,176,200', name: 'algodón rayado', sku: SKU_RAYAS, texture: 'stripes' },
];

// TAG_PALETTE = todos los colores conocidos. La UI filtra por `sku`/posesión;
// el "primer color libre" al crear un tag sin elegir sale SOLO de los base
// (ver firstFreeColor en el store), así que sumar pagos no cambia esa asignación.
export const TAG_PALETTE: TagColor[] = [...BASE_COLORS, ...PAID_COLORS];

/** Busca el color en el catálogo por hex. */
export function catalogColor(value: string): TagColor | undefined {
  return TAG_PALETTE.find((c) => c.value === value);
}

/** Colores que el usuario puede usar: los base + los de sus SKUs. */
export function availableColors(ownedSkus: readonly string[]): TagColor[] {
  return TAG_PALETTE.filter((c) => !c.sku || ownedSkus.includes(c.sku));
}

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
