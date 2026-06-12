import type { CSSProperties } from 'react';
import { rgbOf, tagInk } from '@/domain/tags';

// Fondo de una tarjeta/evento según sus #tags: el COLOR REAL del tag (igual que
// las tarjetas de la sección #tags), con texto en "ink" (el mismo tono oscurecido)
// para que siga legible en claro y oscuro. Se usa en TODAS las secciones.
//   - 1 tag  → color sólido.
//   - 2+ tags → degradado que MEZCLA los colores.
// Sin tags = sin fondo (undefined).
export function tagBackgroundStyle(colors: string[]): CSSProperties | undefined {
  if (colors.length === 0) return undefined;
  const background =
    colors.length === 1
      ? colors[0]
      : `linear-gradient(120deg, ${colors
          .map((c, i) => `${c} ${Math.round((i / (colors.length - 1)) * 100)}%`)
          .join(', ')})`;
  return {
    background,
    color: tagInk(rgbOf(colors[0])),
  };
}
