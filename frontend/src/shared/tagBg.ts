import type { CSSProperties } from 'react';
import { catalogColor, rgbOf, tagInk, type TagTexture } from '@/domain/tags';

// Textura y fondo de un color de etiqueta. Vive en shared (no en features/store)
// porque lo usan tanto la tienda/picker como el fondo de CUALQUIER evento.
//
// La textura es un SVG en un data-URI de fondo, no elementos: así una sola regla
// CSS la repite (tile) a cualquier tamaño —un chip, un swatch o una tarjeta de
// evento entera— con el mismo tono del color, oscurecido, para que se lea sin
// gritar. Un color sin textura (o desconocido) es su fondo plano, que es lo que
// la app dibujaba antes.

function texturaSVG(texture: TagTexture, rgb: string): string {
  const tinta = tagInk(rgb).replace('rgb(', 'rgba(').replace(')', ', 0.6)');
  let contenido: string;
  let size = 12;

  switch (texture) {
    case 'confetti':
      size = 14;
      contenido =
        `<circle cx="3.5" cy="3.5" r="2.4" fill="${tinta}"/>` +
        `<circle cx="10.5" cy="10.5" r="2.4" fill="${tinta}"/>`;
      break;
    case 'dots':
      size = 11;
      contenido = `<circle cx="5.5" cy="5.5" r="2.1" fill="${tinta}"/>`;
      break;
    case 'rings':
      size = 13;
      contenido = `<circle cx="6.5" cy="6.5" r="3.8" fill="none" stroke="${tinta}" stroke-width="2"/>`;
      break;
    case 'stripes':
      size = 9;
      contenido = `<path d="M-3,3 L3,-3 M0,9 L9,0 M6,12 L12,6" stroke="${tinta}" stroke-width="2.4"/>`;
      break;
  }

  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}'>` +
    contenido +
    `</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Estilo de fondo (color + textura) para inyectar en cualquier elemento. */
export function colorBackground(value: string, rgb: string): CSSProperties {
  const color = catalogColor(value);
  const base: CSSProperties = { background: value };
  if (!color?.texture) return base;
  return {
    backgroundColor: value,
    backgroundImage: texturaSVG(color.texture, rgb),
    backgroundRepeat: 'repeat',
  };
}

// Fondo de una tarjeta/evento según sus #tags.
//
// REGLA (pedida por el usuario): el PRIMER tag del evento se apodera de TODO el
// evento —su color Y su textura—; los demás tags quedan como chips normales. Se
// descartó el degradado que mezclaba todos los colores: con texturas, mezclar
// era ilegible, y "el primero manda" es una regla que el usuario controla con
// solo ordenar sus #hashtags.
//
// Sin tags = sin fondo (undefined).
export function tagBackgroundStyle(colors: string[]): CSSProperties | undefined {
  if (colors.length === 0) return undefined;
  const primero = colors[0];
  return {
    ...colorBackground(primero, rgbOf(primero)),
    color: tagInk(rgbOf(primero)),
  };
}
