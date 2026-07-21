// Catálogo de colores de etiqueta y los paquetes que los desbloquean.
//
// ⚠️ FUENTE DE VERDAD. Espejado en los dos clientes, que lo necesitan para
// DIBUJAR (un chip no puede esperar una petición para saber de qué color es):
//   · frontend/src/domain/tags.ts
//   · recallyah-mono/apps/mobile/src/theme/theme.ts
// Hay un test anti-drift que compara los tres, igual que con la fórmula de puntos.
//
// LA REGLA DEL PRODUCTO, para no repreguntarla:
//   Pro define CUÁNTAS etiquetas tenés (5 gratis / 12 Pro).
//   Las monedas definen CÓMO SE VEN.
// Un paquete de colores NO sube el cupo. Y Pro no regala ni un color: los
// comprables se pagan con geckcoin seas Pro o no.
//
// POR QUÉ EL HEX SIGUE SIENDO LA IDENTIDAD (y no un id tipo "coral-bolas"):
// `tags.color` guarda este hex, lo valida un regex en el DTO, y tiene un unique
// en la DB. Los dos clientes lo meten directo en ~15 lugares (fondos, gradientes,
// puntos) y lo parsean sin validar — un id no-hex se convierte en "NaN,NaN,NaN"
// EN SILENCIO y termina pintando negro o reventando. Manteniendo el hex, la
// textura es un dato de PRESENTACIÓN: si algún lado no la conoce, dibuja el color
// plano, que es exactamente lo que ya funciona hoy.

/** Textura que se dibuja ENCIMA del color de fondo. Ausente = color plano. */
export type TagTexture = 'dots' | 'rings' | 'stripes' | 'confetti';

export interface TagColor {
  /** Hex #rrggbb. Es la IDENTIDAD: lo que se guarda y lo que es único por tag. */
  value: string;
  /** "r,g,b" precalculado, para derivar tinta y transparencias sin parsear. */
  rgb: string;
  /** Familia, para la UI de la tienda y accesibilidad. */
  name: string;
  /** SKU que lo desbloquea. Ausente = gratis para todos. */
  sku?: string;
  /** Ausente = plano. */
  texture?: TagTexture;
}

// Los 12 de siempre. GRATIS, y se quedan gratis: quitarle colores a quien ya los
// usa para después vendérselos es la clase de cambio que rompe la confianza.
export const BASE_COLORS: readonly TagColor[] = [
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

// Colores comprables. Cada hex es ÚNICO en todo el catálogo (lo verifica un test):
// si dos entradas compartieran hex, el unique de la DB impediría tener las dos a
// la vez y el usuario no entendería por qué.
export const PAID_COLORS: readonly TagColor[] = [
  // CONFETI — fondo pastel con bolitas del mismo tono, más oscuras. Es el que
  // pidió el usuario ("coral tipo bolas sobre fondo rojo suave").
  { value: '#f6b4a8', rgb: '246,180,168', name: 'coral confeti', sku: SKU_CONFETI, texture: 'confetti' },
  { value: '#f7d7a1', rgb: '247,215,161', name: 'miel confeti', sku: SKU_CONFETI, texture: 'confetti' },
  { value: '#b6e3b0', rgb: '182,227,176', name: 'menta confeti', sku: SKU_CONFETI, texture: 'confetti' },
  { value: '#b3d4f5', rgb: '179,212,245', name: 'cielo confeti', sku: SKU_CONFETI, texture: 'confetti' },
  { value: '#d0c0f2', rgb: '208,192,242', name: 'lila confeti', sku: SKU_CONFETI, texture: 'confetti' },
  { value: '#f5b8e4', rgb: '245,184,228', name: 'rosa confeti', sku: SKU_CONFETI, texture: 'confetti' },

  // TIERRA — tonos apagados y cálidos, sin textura. Para quien quiere que la app
  // no grite.
  { value: '#c9a68a', rgb: '201,166,138', name: 'arena', sku: SKU_TIERRA },
  { value: '#b98d78', rgb: '185,141,120', name: 'terracota', sku: SKU_TIERRA },
  { value: '#a3a380', rgb: '163,163,128', name: 'oliva', sku: SKU_TIERRA },
  { value: '#8fa89b', rgb: '143,168,155', name: 'salvia', sku: SKU_TIERRA },
  { value: '#b0a0b8', rgb: '176,160,184', name: 'malva', sku: SKU_TIERRA },
  { value: '#c4a5a0', rgb: '196,165,160', name: 'rosa viejo', sku: SKU_TIERRA },

  // NOCHE — saturados y profundos, con anillos. Contrastan fuerte con los
  // pasteles del plan gratis.
  { value: '#7a9cc6', rgb: '122,156,198', name: 'acero', sku: SKU_NOCHE, texture: 'rings' },
  { value: '#8f86c9', rgb: '143,134,201', name: 'índigo', sku: SKU_NOCHE, texture: 'rings' },
  { value: '#6fae9f', rgb: '111,174,159', name: 'jade', sku: SKU_NOCHE, texture: 'rings' },
  { value: '#c58a9b', rgb: '197,138,155', name: 'vino', sku: SKU_NOCHE, texture: 'rings' },
  { value: '#a89268', rgb: '168,146,104', name: 'bronce', sku: SKU_NOCHE, texture: 'rings' },
  { value: '#7f9aa8', rgb: '127,154,168', name: 'pizarra', sku: SKU_NOCHE, texture: 'rings' },

  // RAYAS — diagonales suaves.
  { value: '#f2a9a0', rgb: '242,169,160', name: 'ladrillo rayado', sku: SKU_RAYAS, texture: 'stripes' },
  { value: '#efc98c', rgb: '239,201,140', name: 'mostaza rayada', sku: SKU_RAYAS, texture: 'stripes' },
  { value: '#a5ddc8', rgb: '165,221,200', name: 'agua rayada', sku: SKU_RAYAS, texture: 'stripes' },
  { value: '#9fc4e8', rgb: '159,196,232', name: 'mar rayado', sku: SKU_RAYAS, texture: 'stripes' },
  { value: '#c9b6e0', rgb: '201,182,224', name: 'uva rayada', sku: SKU_RAYAS, texture: 'stripes' },
  { value: '#e8b0c8', rgb: '232,176,200', name: 'algodón rayado', sku: SKU_RAYAS, texture: 'stripes' },
];

export const ALL_COLORS: readonly TagColor[] = [...BASE_COLORS, ...PAID_COLORS];

export type StoreCurrency = 'geckcoin' | 'gcoin';

/** 'color' = paquete de colores de etiqueta; 'skin' = diseño de tarjeta (móvil). */
export type CatalogKind = 'color' | 'skin';

export interface CatalogItem {
  sku: string;
  name: string;
  description: string;
  price: number;
  currency: StoreCurrency;
  kind: CatalogKind;
}

// SKINS: diseños de tarjeta que se equipan a una etiqueta (Tag.skinId) y pintan
// SUS eventos. Son de MÓVIL (render con react-native-svg). El sku es `skin.<id>`,
// donde <id> es el id del skin en el catálogo del cliente. La web ignora los
// items kind:'skin' (no los vende ni los renderiza).
export const SKIN_SKU_PREFIX = 'skin.';
export function skinSku(id: string): string {
  return `${SKIN_SKU_PREFIX}${id}`;
}

const SKIN_ITEMS: readonly CatalogItem[] = [
  // Tintables: 120 geckcoin (el usuario elige el matiz vía el color del tag).
  { sku: skinSku('libreta'), name: 'Libreta', description: 'Papel con renglones.', price: 120, currency: 'geckcoin', kind: 'skin' },
  { sku: skinSku('constelacion'), name: 'Constelación', description: 'Cielo nocturno con estrellas.', price: 120, currency: 'geckcoin', kind: 'skin' },
  { sku: skinSku('neon'), name: 'Neón', description: 'Grid oscuro con glow.', price: 120, currency: 'geckcoin', kind: 'skin' },
  { sku: skinSku('medalla'), name: 'Medalla', description: 'Metal grabado.', price: 120, currency: 'geckcoin', kind: 'skin' },
  // Fijos: 35 gcoin (paleta cerrada, no se tinta).
  { sku: skinSku('holografico'), name: 'Holográfico', description: 'Foil iridiscente animado.', price: 35, currency: 'gcoin', kind: 'skin' },
  { sku: skinSku('vitral'), name: 'Vitral', description: 'Vidrio emplomado.', price: 35, currency: 'gcoin', kind: 'skin' },
  { sku: skinSku('titanio'), name: 'Titanio', description: 'Metal cepillado.', price: 35, currency: 'gcoin', kind: 'skin' },
  // Kintsugi: en el diseño se DESBLOQUEA (racha recuperada). Por ahora vendible
  // para poder probarlo; el unlock real queda para otro ticket.
  { sku: skinSku('kintsugi'), name: 'Kintsugi', description: 'Mármol negro con grieta de oro.', price: 35, currency: 'gcoin', kind: 'skin' },
];

// Precios. Con el techo diario de 12 geckcoin, 40 son unos tres o cuatro días de
// cumplir: se siente ganado sin volverse una tarea. Los texturizados valen más
// porque son los que se notan.
//
// TODO se paga en geckcoin: es lo que se gana cumpliendo. No hay cosmético que
// exija gcoin — ese es el punto de "no se compra progreso ni estatus con plata".
export const CATALOG: readonly CatalogItem[] = [
  { sku: SKU_CONFETI, name: 'Confeti', description: 'Seis colores con bolitas.', price: 60, currency: 'geckcoin', kind: 'color' },
  { sku: SKU_TIERRA, name: 'Tierra', description: 'Seis tonos apagados y cálidos.', price: 40, currency: 'geckcoin', kind: 'color' },
  { sku: SKU_NOCHE, name: 'Noche', description: 'Seis colores profundos con anillos.', price: 60, currency: 'geckcoin', kind: 'color' },
  { sku: SKU_RAYAS, name: 'Rayas', description: 'Seis colores con diagonales suaves.', price: 60, currency: 'geckcoin', kind: 'color' },
  ...SKIN_ITEMS,
];

export function catalogItem(sku: string): CatalogItem | undefined {
  return CATALOG.find((i) => i.sku === sku);
}

/**
 * ¿Puede este usuario equipar este skin? Requiere haberlo comprado (sku
 * `skin.<id>`). Misma defensa que canUseColor: el skinId viaja desde el cliente
 * al equipar, así que sin esto se equipa un skin no comprado a mano.
 * `null` (des-equipar) siempre se permite.
 */
export function canUseSkin(skinId: string | null, ownedSkus: readonly string[]): boolean {
  if (!skinId) return true;
  return ownedSkus.includes(skinSku(skinId));
}

/**
 * ¿Puede este usuario usar este color? Los base siempre; los de paquete, solo si
 * lo compró.
 *
 * Es la defensa contra el atajo obvio: el color viaja DESDE el cliente en
 * POST /tags y PATCH /tags/:id, así que sin esto cualquiera se queda un color
 * pago mandando el hex a mano.
 *
 * Un hex desconocido (que no esté en el catálogo) se ACEPTA: hay tags viejos con
 * colores que ya no están en la lista, y bloquearlos rompería cuentas existentes.
 * El regex del DTO ya garantiza que sea un color válido.
 */
export function canUseColor(value: string, ownedSkus: readonly string[]): boolean {
  const color = ALL_COLORS.find((c) => c.value === value);
  if (!color || !color.sku) return true;
  return ownedSkus.includes(color.sku);
}

/** Los colores que este usuario puede usar hoy. */
export function availableColors(ownedSkus: readonly string[]): TagColor[] {
  return ALL_COLORS.filter((c) => !c.sku || ownedSkus.includes(c.sku));
}
