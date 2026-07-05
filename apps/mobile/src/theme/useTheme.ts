import { useColorScheme } from "react-native";
import { makeTheme, type Theme } from "./theme";

// Resuelve el theme (light/dark) desde el esquema del sistema. `useColorScheme()`
// es reactivo: si el usuario cambia el modo del SO, los componentes que usan este
// hook se re-renderizan con el theme correcto. Mantiene `theme.ts` standalone
// (este archivo es el único que importa de React Native).
export function useTheme(): Theme {
  // `useColorScheme()` puede devolver "light" | "dark" | null | "unspecified"
  // según la versión de RN; solo "dark" fuerza el theme oscuro, el resto → claro.
  const scheme = useColorScheme();
  return makeTheme(scheme === "dark" ? "dark" : "light");
}

export type { Theme } from "./theme";
