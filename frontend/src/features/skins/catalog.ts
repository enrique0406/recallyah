import type { Skin } from './types';

// Los 8 skins. ESPEJO EXACTO de apps/mobile/src/features/skins/catalog.ts — los
// datos (stops/paletas) deben coincidir para que un skin equipado se vea IGUAL
// en web y móvil. Tintables (geckcoin, el usuario elige el matiz) + fijos (gcoin,
// paleta cerrada). Claves de stop/palette que lee cada renderer:
//   libreta: paper rule margin hole text label bar
//   medalla: g1 g2 g3 text label
//   neon: fondo grid glow text label bar
//   constelacion: g1 g2 g3 star halo text label bar
//   holografico: c1..c5 text label bg
//   kintsugi: bg1 bg2 bg3 crackDark crackLight text label barA barB bg
//   vitral: base p1..p6 lead text label bar bg textShadow
//   titanio: g1..g7 text label bar bg

export const SKINS: readonly Skin[] = [
  // --- Tintables (120 geckcoin) ---------------------------------------------
  {
    kind: 'tintable',
    id: 'libreta',
    name: 'Libreta',
    rarity: 'comun',
    price: { currency: 'geckocoins', amount: 120 },
    stops: {
      paper: { dh: 0, s: 42, l: 95 },
      rule: { dh: 0, s: 22, l: 80 },
      margin: { dh: 0, s: 72, l: 62 },
      hole: { dh: 0, s: 25, l: 86 },
      text: { dh: 0, s: 50, l: 24 },
      label: { dh: 0, s: 35, l: 42 },
      bar: { dh: 0, s: 40, l: 55 },
    },
  },
  {
    kind: 'tintable',
    id: 'medalla',
    name: 'Medalla',
    rarity: 'legendario',
    price: { currency: 'geckocoins', amount: 120 },
    stops: {
      g1: { dh: 0, s: 70, l: 72 },
      g2: { dh: -8, s: 62, l: 50 },
      g3: { dh: -14, s: 60, l: 33 },
      text: { dh: -14, s: 65, l: 16 },
      label: { dh: -14, s: 50, l: 26 },
    },
  },
  {
    kind: 'tintable',
    id: 'neon',
    name: 'Neón',
    rarity: 'epico',
    price: { currency: 'geckocoins', amount: 120 },
    stops: {
      fondo: { dh: 0, s: 22, l: 7 },
      grid: { dh: 0, s: 90, l: 62, a: 0.17 },
      glow: { dh: 0, s: 95, l: 60, a: 0.26 },
      text: { dh: 0, s: 80, l: 93 },
      label: { dh: 0, s: 85, l: 72 },
      bar: { dh: 0, s: 90, l: 60 },
    },
  },
  {
    kind: 'tintable',
    id: 'constelacion',
    name: 'Constelación',
    rarity: 'raro',
    price: { currency: 'geckocoins', amount: 120 },
    stops: {
      g1: { dh: 0, s: 45, l: 13 },
      g2: { dh: 35, s: 42, l: 24 },
      g3: { dh: 75, s: 40, l: 36 },
      star: { dh: 50, s: 90, l: 80 },
      halo: { dh: 50, s: 85, l: 75, a: 0.14 },
      text: { dh: 0, s: 0, l: 100 }, // #fff, invariante al matiz
      label: { dh: 0, s: 30, l: 85 },
      bar: { dh: 50, s: 85, l: 72 },
    },
  },

  // --- Fijos (35 gcoin, salvo kintsugi) -------------------------------------
  {
    kind: 'fixed',
    id: 'holografico',
    name: 'Holográfico',
    rarity: 'mitico',
    price: { currency: 'gcoins', amount: 35 },
    palette: {
      c1: '#FFB3C7',
      c2: '#C6B9FF',
      c3: '#9FE8E0',
      c4: '#FFE29A',
      c5: '#FFB3C7',
      text: 'rgba(60,25,55,0.92)',
      label: 'rgba(60,25,55,0.7)',
      bar: 'rgba(60,25,55,0.8)',
      bg: '#C6B9FF',
    },
  },
  {
    kind: 'fixed',
    id: 'kintsugi',
    name: 'Kintsugi',
    rarity: 'unico',
    price: { currency: 'gcoins', amount: 0 },
    unlockCondition: 'streak_recovered',
    palette: {
      bg1: '#1E1E22',
      bg2: '#2C2B31',
      bg3: '#141416',
      crackDark: '#C9962E',
      crackLight: '#F5D98A',
      text: '#F7EFDD',
      label: 'rgba(240,212,154,0.65)',
      barA: '#C9962E',
      barB: '#F5D98A',
      bg: '#1E1E22',
    },
  },
  {
    kind: 'fixed',
    id: 'vitral',
    name: 'Vitral',
    rarity: 'legendario',
    price: { currency: 'gcoins', amount: 35 },
    // Blanco y negro LIMPIO: vidrios claros (blancos/grises muy suaves) con el
    // plomo negro marcado. Texto oscuro (sin sombra: el vidrio es claro).
    palette: {
      base: '#ECEDEF',
      p1: '#FFFFFF',
      p2: '#F1F2F4',
      p3: '#E3E5E8',
      p4: '#FAFBFC',
      p5: '#EAEBEE',
      p6: '#F5F6F8',
      lead: '#141416',
      text: '#17181B',
      label: 'rgba(23,24,27,0.66)',
      bar: 'rgba(23,24,27,0.6)',
      bg: '#F1F2F4',
    },
  },
  {
    kind: 'fixed',
    id: 'titanio',
    name: 'Titanio',
    rarity: 'epico',
    price: { currency: 'gcoins', amount: 35 },
    // Cromo pulido: reflejo vertical (cielo claro → brillo → línea de horizonte
    // oscura → suelo claro). Look de metal pulido, sin líneas de cepillado.
    palette: {
      g1: '#C6CBD1', // arriba, claro
      g2: '#E6EAEF', // brillo
      g3: '#565B61', // línea de horizonte (oscura)
      g4: '#6F747A', // justo debajo del horizonte
      g5: '#AAAFB5', // medio
      g6: '#D2D7DD', // abajo, claro
      g7: '#4E5257', // borde más oscuro
      text: '#181B1F',
      label: 'rgba(24,27,31,0.68)',
      bar: 'rgba(24,27,31,0.58)',
      bg: '#D2D7DD',
    },
  },
];

export function skinById(id: string): Skin | undefined {
  return SKINS.find((s) => s.id === id);
}

// SKU de tienda de un skin (espejo del backend `skin.<id>`). Con él se chequea
// posesión contra `ownedSkus`.
export const SKIN_SKU_PREFIX = 'skin.';
export function skinSku(id: string): string {
  return `${SKIN_SKU_PREFIX}${id}`;
}
