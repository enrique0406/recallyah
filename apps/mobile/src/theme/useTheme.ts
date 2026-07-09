import { useColorScheme } from "react-native";
import { makeTheme, type Theme } from "./theme";
import { useThemeMode } from "./ThemeMode";

// Resuelve el theme (light/dark) combinando la preferencia del usuario
// (claro/oscuro/sistema, de useThemeMode) con el esquema del SO. "system" (o sin
// provider) sigue al SO como antes; "light"/"dark" lo fuerzan. `useColorScheme()`
// es reactivo: si el usuario cambia el modo del SO en modo "system", re-renderiza.
export function useTheme(): Theme {
  const scheme = useColorScheme();
  const { mode, accentId } = useThemeMode();
  const resolved =
    mode === "light" ? "light" : mode === "dark" ? "dark" : scheme === "dark" ? "dark" : "light";
  return makeTheme(resolved, accentId);
}

export type { Theme } from "./theme";
