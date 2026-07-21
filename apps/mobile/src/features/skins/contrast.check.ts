import { SKINS } from "./catalog";
import { contrastRatio, dominantBg, resolveRoles } from "./derive";

// Chequeo de contraste (deliverable del sistema de skins). Garantía dura: el texto
// SIEMPRE se lee. Recorre los 8 skins × 12 matices (cada 30°) y valida WCAG ≥4.5:1
// entre `text` y el fondo dominante.
//
// Va como FUNCIÓN (no como test de jest) porque el móvil todavía no tiene runner
// configurado (jest-expo). Cuando se agregue, el test es un wrapper de una línea:
//   for (const v of contrastViolations()) throw new Error(...)
// Ya se validó a mano: mín. observado medalla 5.24, resto > 6.

const HUES = Array.from({ length: 12 }, (_, i) => i * 30);
const MIN_RATIO = 4.5;

export interface ContrastViolation {
  skin: string;
  hue: number;
  ratio: number;
}

/** Devuelve las combinaciones skin×matiz que NO alcanzan 4.5:1 (vacío = todo OK). */
export function contrastViolations(): ContrastViolation[] {
  const out: ContrastViolation[] = [];
  for (const skin of SKINS) {
    for (const hue of HUES) {
      const { text } = resolveRoles(skin, hue);
      const ratio = contrastRatio(text, dominantBg(skin, hue));
      if (ratio < MIN_RATIO) out.push({ skin: skin.id, hue, ratio: Math.round(ratio * 100) / 100 });
    }
  }
  return out;
}
