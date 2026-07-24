import { useId } from "react";
import { StyleSheet } from "react-native";
import Svg, { Circle, Defs, Path, Pattern, Rect } from "react-native-svg";
import { catalogColor } from "./theme";

// Textura de un color de etiqueta, tileada sobre TODO el contenedor padre.
//
// Espejo del `texturaSVG` del web (`recallyah/frontend/src/shared/tagBg.ts`): el
// mismo patrón, mismos tamaños y misma tinta (el tono del color oscurecido, algo
// opaco, para que se lea sin gritar). En web es un SVG de fondo tileado por CSS;
// en RN no hay background-image, así que se dibuja un <Pattern> de react-native-svg
// y se rellena un <Rect> al 100%. El padre debe tener `overflow:"hidden"` y su
// borderRadius para recortarla.
//
// Degradación: un color sin textura (o desconocido) NO renderiza nada → el padre
// queda con su color plano, que es lo que la app dibujaba antes.

/** Tinta del patrón: el tono, oscurecido al 45% y a 0.6 de opacidad. */
function texInk(rgb: string): string {
  const [r, g, b] = rgb.split(",").map(Number);
  const f = 0.45;
  return `rgba(${Math.round(r * f)}, ${Math.round(g * f)}, ${Math.round(b * f)}, 0.6)`;
}

export function TagTexture({
  hex,
  rgb,
  w,
  h,
}: {
  hex: string;
  rgb: string;
  /** Tamaño real del contenedor. Sin esto, RN-svg con "100%" a veces sólo tapa
   *  una parte (el ancho por flex resuelve mal). Con números tapa TODO. */
  w?: number;
  h?: number;
}) {
  const color = catalogColor(hex);
  if (!color?.texture) return null;

  const tinta = texInk(rgb);
  const texture = color.texture;
  // Id ÚNICO por instancia (useId): react-native-svg no maneja bien ids de
  // <Pattern> duplicados entre distintos <Svg> (p. ej. el mismo color en el
  // ejemplo del evento Y en su swatch) — uno renderiza la textura incompleta o
  // vacía. Con un id por instancia cada textura tiene su propio patrón.
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = `tex-${texture}-${uid}`;

  let size = 12;
  let contenido: React.ReactNode = null;
  switch (texture) {
    case "confetti":
      size = 14;
      contenido = (
        <>
          <Circle cx={3.5} cy={3.5} r={2.4} fill={tinta} />
          <Circle cx={10.5} cy={10.5} r={2.4} fill={tinta} />
        </>
      );
      break;
    case "dots":
      size = 11;
      contenido = <Circle cx={5.5} cy={5.5} r={2.1} fill={tinta} />;
      break;
    case "rings":
      size = 13;
      contenido = <Circle cx={6.5} cy={6.5} r={3.8} fill="none" stroke={tinta} strokeWidth={2} />;
      break;
    case "stripes":
      size = 9;
      contenido = (
        <Path d="M-3,3 L3,-3 M0,9 L9,0 M6,12 L12,6" stroke={tinta} strokeWidth={2.4} fill="none" />
      );
      break;
  }

  const dw = w && w > 0 ? w : "100%";
  const dh = h && h > 0 ? h : "100%";
  return (
    <Svg style={StyleSheet.absoluteFill} width={dw} height={dh} pointerEvents="none">
      <Defs>
        <Pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse">
          {contenido}
        </Pattern>
      </Defs>
      <Rect x={0} y={0} width={dw} height={dh} fill={`url(#${id})`} />
    </Svg>
  );
}
