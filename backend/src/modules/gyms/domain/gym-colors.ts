// El color de un gimnasio es el color de su carpeta ("#gym") en la app de las personas, así que sale de
// la paleta de colores del TEMA de la app (los 12 colores base de las etiquetas), no de un color libre.
// Espejo de BASE_COLORS en apps/mobile/src/theme/theme.ts.
export const GYM_COLORS = [
  '#f4a6b6', // fresa
  '#f59e8e', // coral
  '#f7c293', // durazno
  '#f3d27a', // amarillo
  '#a8e0a0', // verde
  '#9fd9bf', // menta
  '#8fd9d0', // turquesa
  '#a8cdf0', // cielo
  '#93b4f0', // azul
  '#c4b3ee', // lavanda
  '#f0a6dd', // rosa
  '#cdd2dc', // gris
] as const;

export const DEFAULT_GYM_COLOR = GYM_COLORS[0];

export const isGymColor = (c: string): boolean => (GYM_COLORS as readonly string[]).includes(c.trim().toLowerCase());
