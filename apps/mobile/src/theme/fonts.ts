import {
  useFonts,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from "@expo-google-fonts/bricolage-grotesque";
import {
  SchibstedGrotesk_400Regular,
  SchibstedGrotesk_500Medium,
  SchibstedGrotesk_600SemiBold,
  SchibstedGrotesk_700Bold,
} from "@expo-google-fonts/schibsted-grotesk";

// Fuentes de la MARCA (login/landing web): Bricolage Grotesque para títulos y
// controles, Schibsted Grotesk para el cuerpo. El peso va horneado en el nombre
// de la familia → se setea `fontFamily`, NO `fontWeight` (evita el bold sintético
// de Android). Ver DESIGN-TOKENS §10.
export const brandFonts = {
  /** Título / marca / submit. Bricolage 800. */
  h800: "BricolageGrotesque_800ExtraBold",
  /** Labels / pestañas / títulos de card. Bricolage 700. */
  h700: "BricolageGrotesque_700Bold",
  /** Cuerpo (subtítulo, inputs, términos). Schibsted 400. */
  body: "SchibstedGrotesk_400Regular",
  body500: "SchibstedGrotesk_500Medium",
  /** Error / énfasis. Schibsted 600. */
  body600: "SchibstedGrotesk_600SemiBold",
  body700: "SchibstedGrotesk_700Bold",
} as const;

// Carga las fuentes de marca (assets .ttf bundleados, sin red). Devuelve
// [loaded, error]. expo-font ya está en el dev build (lo trae expo-router), así
// que no hace falta un rebuild nativo. Mientras cargan, RN cae a la fuente del
// sistema; conviene gatear el render para evitar el "flash".
export function useBrandFonts() {
  return useFonts({
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    SchibstedGrotesk_400Regular,
    SchibstedGrotesk_500Medium,
    SchibstedGrotesk_600SemiBold,
    SchibstedGrotesk_700Bold,
  });
}
