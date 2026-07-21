import { useMemo } from "react";
import { useWindowDimensions } from "react-native";

// Medidas relativas al viewport, con tope mínimo y máximo.
//
// POR QUÉ EXISTE: el resto del theme está en dp fijo (ver la cabecera de
// `theme.ts`), que escala por densidad pero NO por tamaño de pantalla. Un HUD
// dimensionado en dp se ve correcto en un teléfono de 6" y diminuto en una
// tablet. Esto es el equivalente del `clamp(min, Xvw, max)` de CSS, que es lo
// que la web usa para lo mismo.
//
// El patrón ya se venía haciendo a mano en 7 archivos (`PetZone.tsx:25-27` es el
// canónico); acá queda en un solo lugar con nombre.
//
// ALCANCE: por ahora lo usan SOLO las monedas. No se migró el resto de la app a
// propósito — cambiar ~100 pantallas de golpe es un riesgo que no compensa. Si
// se migra, que sea de a un feature por vez.

/** Redondea a dp entero: medios dp producen bordes borrosos en Android. */
function dp(n: number): number {
  return Math.round(n);
}

export interface VwOptions {
  /** Piso: por debajo de esto el elemento deja de ser legible/tocable. */
  min: number;
  /** Techo: por encima de esto el elemento se ve desproporcionado. */
  max: number;
}

/**
 * Porcentaje del ancho de la ventana, recortado entre `min` y `max`.
 * Versión pura (sin hooks) para poder testearla y usarla dentro de `makeStyles`.
 */
export function vw(width: number, pct: number, { min, max }: VwOptions): number {
  return dp(Math.min(max, Math.max(min, width * pct)));
}

/**
 * Igual que `vw` pero atado al ancho vivo de la ventana. Se re-calcula al rotar
 * el teléfono o al cambiar de tamaño la ventana (tablets, escritorio).
 */
export function useVw(pct: number, opts: VwOptions): number {
  const { width } = useWindowDimensions();
  return useMemo(() => vw(width, pct, opts), [width, pct, opts.min, opts.max]);
}
