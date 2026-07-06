import {
  useFonts,
  BricolageGrotesque_400Regular,
  BricolageGrotesque_500Medium,
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from "@expo-google-fonts/bricolage-grotesque";

// Fuente ÚNICA de la app: Bricolage Grotesque en todos sus pesos (la misma que
// los títulos). El usuario la quiere en TODA la app, sin mezclar con otra. El
// peso va horneado en el nombre de la familia → se setea `fontFamily`, NO
// `fontWeight` (evita el bold sintético de Android). Las claves `body*` se
// mantienen por compatibilidad, pero todas resuelven a Bricolage.
export const brandFonts = {
  /** Título / marca / valores de stat. Bricolage 800. */
  h800: "BricolageGrotesque_800ExtraBold",
  /** Nombres / labels / títulos de card / botones. Bricolage 700. */
  h700: "BricolageGrotesque_700Bold",
  /** Cuerpo regular (subtítulos, hints). Bricolage 400. */
  body: "BricolageGrotesque_400Regular",
  /** Cuerpo medio. Bricolage 500. */
  body500: "BricolageGrotesque_500Medium",
  /** Cuerpo semibold (meta, chips). Bricolage 600. */
  body600: "BricolageGrotesque_600SemiBold",
  /** Énfasis. Bricolage 700. */
  body700: "BricolageGrotesque_700Bold",
} as const;

// Carga la familia de marca (assets .ttf bundleados, sin red). Devuelve
// [loaded, error]. Mientras cargan, RN cae a la fuente del sistema; el
// BootSplash gatea el render lo suficiente para que ya estén listas.
export function useBrandFonts() {
  return useFonts({
    BricolageGrotesque_400Regular,
    BricolageGrotesque_500Medium,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });
}
