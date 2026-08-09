import { Appearance } from "react-native";
import * as SecureStore from "expo-secure-store";
import { makeTheme, ACCENTS, DEFAULT_ACCENT_ID, type ColorScheme } from "../theme/theme";

// Paleta REAL de la app, resuelta para consumo de los widgets — SIEMPRE fuera
// de cualquier función "widget" de iOS (nunca se importa este módulo desde
// ahí: ver la nota grande en RecallyahStatusWidget.tsx sobre por qué un
// import externo referenciado dentro de "widget" tira ReferenceError). Este
// archivo corre como JS normal en WidgetSync.tsx / androidWidgetContent.ts,
// con acceso a SecureStore y a `makeTheme()`, y lo que sale son primitivos
// (hex) que sí se pueden pasar como props.
//
// Mismas claves que ThemeMode.tsx (el llavero que ya usa la app para
// persistir el modo/acento elegidos en Ajustes) — si cambian ahí, cambiar acá.
const MODE_KEY = "recallyah.themeMode";
const ACCENT_KEY = "recallyah.themeAccent";

export interface WidgetPalette {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  cardLip: string;
  text: string;
  textSoft: string;
  textFaint: string;
  accent: string;
  accentDeep: string;
  accentSoft: string;
  accentText: string;
  onAccent: string;
  streak: string;
  streakSoft: string;
  streakText: string;
  heat0: string;
  heat1: string;
  heat2: string;
  heat3: string;
}

function paletteFrom(scheme: ColorScheme, accentId: string): WidgetPalette {
  const t = makeTheme(scheme, accentId);
  return {
    bg: t.colors.bg,
    surface: t.colors.surface,
    surface2: t.colors.surface2,
    border: t.colors.border,
    cardLip: t.colors.cardLip,
    text: t.colors.text,
    textSoft: t.colors.textSoft,
    textFaint: t.colors.textFaint,
    accent: t.colors.accent,
    accentDeep: t.colors.accentDeep,
    accentSoft: t.colors.accentSoft,
    accentText: t.colors.accentText,
    onAccent: t.colors.onAccent,
    streak: t.colors.streak,
    streakSoft: t.colors.streakSoft,
    streakText: t.colors.streakText,
    heat0: t.heat[0],
    heat1: t.heat[1],
    heat2: t.heat[2],
    heat3: t.heat[3],
  };
}

/**
 * Resuelve la paleta de los widgets a partir del modo claro/oscuro/sistema y
 * el acento que el usuario eligió en Ajustes (persistidos en SecureStore).
 * Seguro de llamar desde el proceso headless de Android (mismo criterio que
 * resolveWidgetLanguage en copy.ts: solo SecureStore + una API nativa de RN,
 * ninguna de las dos depende de que React/i18next hayan montado nada).
 */
export async function resolveWidgetPalette(): Promise<WidgetPalette> {
  let mode: "light" | "dark" | "system" = "system";
  let accentId = DEFAULT_ACCENT_ID;
  try {
    const saved = await SecureStore.getItemAsync(MODE_KEY);
    if (saved === "light" || saved === "dark" || saved === "system") mode = saved;
  } catch {
    // sin acceso al llavero: cae a los defaults (system + dorado)
  }
  try {
    const saved = await SecureStore.getItemAsync(ACCENT_KEY);
    if (saved && ACCENTS.some((a) => a.id === saved)) accentId = saved;
  } catch {}

  const scheme: ColorScheme =
    mode === "system" ? (Appearance.getColorScheme() === "dark" ? "dark" : "light") : mode;
  return paletteFrom(scheme, accentId);
}
