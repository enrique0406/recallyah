import { BRICOLAGE_BOLD_BASE64, BRICOLAGE_REGULAR_BASE64 } from "./editorFontData";

// @font-face con los mismos pesos 400/700 de Bricolage Grotesque que usa el
// resto de la app (ver src/theme/fonts.ts) — el WebView del editor de notas
// (tentap-editor/TipTap) es un motor de render aparte, no hereda las fuentes
// registradas via expo-font. Dos pesos (no uno) para que <strong>/<h1> tomen
// el archivo Bold real en vez de que el WebView aplique negrita sintética
// (mismo criterio que "fontFamily, no fontWeight" de fonts.ts).
export const EDITOR_FONT_CSS = `
  @font-face {
    font-family: 'Bricolage';
    src: url(data:font/ttf;base64,${BRICOLAGE_REGULAR_BASE64}) format('truetype');
    font-weight: 400;
    font-style: normal;
  }
  @font-face {
    font-family: 'Bricolage';
    src: url(data:font/ttf;base64,${BRICOLAGE_BOLD_BASE64}) format('truetype');
    font-weight: 700;
    font-style: normal;
  }
  .ProseMirror {
    font-family: 'Bricolage', sans-serif;
    /* Mini respiro en ambos bordes (izq/der) para que el texto no quede
       pegado al borde de la pantalla — chico a propósito, para no restarle
       espacio útil al cuerpo de la nota. */
    padding-left: 0.75rem;
    padding-right: 0.75rem;
  }
`;
