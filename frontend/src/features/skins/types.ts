// Skins de tarjetas de evento (las #tags: fondo rico detrás del evento). Portado
// del móvil (apps/mobile/src/features/skins/types.ts) — mantener en ESPEJO. DOS
// familias:
//
//   · TINTABLE (geckcoin): guarda DESPLAZAMIENTOS de matiz (no colores). Recibe
//     el matiz base del color del tag y deriva toda su paleta. Un solo arte sirve
//     para infinitas categorías. Solo rota el MATIZ; S y L de cada stop son fijos
//     (eso mantiene el contraste constante en toda variante).
//   · FIJO (gcoin): trae su paleta completa hardcodeada. Existe porque su
//     identidad depende de colores específicos que se destruyen al rotarlos.
//
// Esa diferencia justifica el precio: NO unificar ambas familias "simplificando".

export type Rarity = 'comun' | 'raro' | 'epico' | 'legendario' | 'mitico' | 'unico';

/** Desplazamiento relativo al matiz base + S/L fijos (+ alpha opcional). */
export interface Stop {
  /** delta de matiz (grados) respecto al matiz base del color del tag. */
  dh: number;
  /** saturación fija (0–100). */
  s: number;
  /** luminosidad fija (0–100). */
  l: number;
  /** alpha (0–1). Ausente = 1. */
  a?: number;
}

export interface TintableSkin {
  kind: 'tintable';
  id: string;
  name: string;
  rarity: Rarity;
  price: { currency: 'geckocoins'; amount: 120 };
  /** Desplazamientos con nombre (paper/text/label/bar/…), relativos al matiz base. */
  stops: Record<string, Stop>;
}

export interface FixedSkin {
  kind: 'fixed';
  id: string;
  name: string;
  rarity: Rarity;
  /** amount 0 = no se compra (se desbloquea, ver unlockCondition). */
  price: { currency: 'gcoins'; amount: number };
  /** Paleta literal (hex u otra cadena de color CSS). */
  palette: Record<string, string>;
  /** Si viene, el skin no se compra: se desbloquea al cumplir la condición. */
  unlockCondition?: 'streak_recovered';
}

export type Skin = TintableSkin | FixedSkin;

/** Claves de rol de color que TODO renderer resuelve (para texto legible). */
export interface SkinRoles {
  /** Color del texto principal (nombre del evento). */
  text: string;
  /** Color de la etiqueta/meta (hora, días, subtítulos). */
  label: string;
  /** Color de la barra de progreso. */
  bar: string;
  /** Sombra de texto opcional (skins donde el texto necesita separarse del fondo). */
  textShadow?: string;
}
