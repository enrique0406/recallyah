import type { ImageSourcePropType } from "react-native";
import type { GeckoType } from "@recallyah/schemas";

// Mapa ESTÁTICO de sprites del pet (v1: 1 frame idle por tipo/fase/tema + huevo).
// Metro exige require() con string literal, así que se listan uno por uno. La
// animación por frames (los 680 sprites) llega en v2.
type PetTheme = "light" | "dark";

const GECKO: Record<string, ImageSourcePropType> = {
  mago_f1_light: require("../../../assets/pet/gecko/mago_f1_light.png"),
  mago_f1_dark: require("../../../assets/pet/gecko/mago_f1_dark.png"),
  mago_f2_light: require("../../../assets/pet/gecko/mago_f2_light.png"),
  mago_f2_dark: require("../../../assets/pet/gecko/mago_f2_dark.png"),
  mago_f3_light: require("../../../assets/pet/gecko/mago_f3_light.png"),
  mago_f3_dark: require("../../../assets/pet/gecko/mago_f3_dark.png"),
  ninja_f1_light: require("../../../assets/pet/gecko/ninja_f1_light.png"),
  ninja_f1_dark: require("../../../assets/pet/gecko/ninja_f1_dark.png"),
  ninja_f2_light: require("../../../assets/pet/gecko/ninja_f2_light.png"),
  ninja_f2_dark: require("../../../assets/pet/gecko/ninja_f2_dark.png"),
  ninja_f3_light: require("../../../assets/pet/gecko/ninja_f3_light.png"),
  ninja_f3_dark: require("../../../assets/pet/gecko/ninja_f3_dark.png"),
  princesa_f1_light: require("../../../assets/pet/gecko/princesa_f1_light.png"),
  princesa_f1_dark: require("../../../assets/pet/gecko/princesa_f1_dark.png"),
  princesa_f2_light: require("../../../assets/pet/gecko/princesa_f2_light.png"),
  princesa_f2_dark: require("../../../assets/pet/gecko/princesa_f2_dark.png"),
  princesa_f3_light: require("../../../assets/pet/gecko/princesa_f3_light.png"),
  princesa_f3_dark: require("../../../assets/pet/gecko/princesa_f3_dark.png"),
};

export const EGG_SPRITE: ImageSourcePropType = require("../../../assets/pet/egg/nest1.png");

// Sprite idle del gecko para (tipo, fase, tema). Cae a fase 1 si falta el arte.
export function geckoSprite(
  tipo: GeckoType,
  fase: number,
  theme: PetTheme,
): ImageSourcePropType {
  return GECKO[`${tipo}_f${fase}_${theme}`] ?? GECKO[`${tipo}_f1_${theme}`];
}
