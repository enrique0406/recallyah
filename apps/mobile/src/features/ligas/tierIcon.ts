import type { ImageSourcePropType } from "react-native";

// Icono (PNG con transparencia) por tier/división. Se dibujan con `contain`
// para que el ícono se note sobre el fondo de la tarjeta sin recortarse.
//   1 Bronce · 2 Plata · 3 Oro · 4 Diamante · 5 Maestro
const TIER_ICONS: Record<number, ImageSourcePropType> = {
  1: require("../../../assets/ligas/bronce.png"),
  2: require("../../../assets/ligas/plata.png"),
  3: require("../../../assets/ligas/oro.png"),
  4: require("../../../assets/ligas/diamante.png"),
  5: require("../../../assets/ligas/maestro.png"),
};

// Tier fuera de rango (o nulo) cae a Bronce: nunca deja la tarjeta sin ícono.
export function tierIcon(tier: number | null | undefined): ImageSourcePropType {
  return TIER_ICONS[tier ?? 1] ?? TIER_ICONS[1];
}
