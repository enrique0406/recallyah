import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as SecureStore from "expo-secure-store";
import { ACCENTS, DEFAULT_ACCENT_ID } from "./theme";

export type ThemeMode = "light" | "dark" | "system";

const KEY = "recallyah.themeMode";
const ACCENT_KEY = "recallyah.themeAccent";
const isMode = (v: unknown): v is ThemeMode => v === "light" || v === "dark" || v === "system";
const isAccent = (v: unknown): v is string =>
  typeof v === "string" && ACCENTS.some((a) => a.id === v);

interface ThemeModeValue {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  /** Acento (tema de color) elegido; deriva todos los tokens de acento. */
  accentId: string;
  setAccent: (id: string) => void;
}

// Default seguro: si algún consumidor llama useThemeMode fuera del provider (p.ej.
// el propio RootLayout antes de montarlo), cae a "system" + dorado y la app sigue
// igual que antes. Así el override es puramente aditivo.
const ThemeModeContext = createContext<ThemeModeValue>({
  mode: "system",
  setMode: () => {},
  accentId: DEFAULT_ACCENT_ID,
  setAccent: () => {},
});

// Preferencias de tema (modo claro/oscuro/sistema + acento) persistidas en el
// llavero. Las lee useTheme para armar el theme final.
export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [accentId, setAccentState] = useState<string>(DEFAULT_ACCENT_ID);

  // Hidrata las preferencias guardadas al arrancar (async; hasta que resuelven,
  // usa los defaults, que son el comportamiento previo).
  useEffect(() => {
    let active = true;
    SecureStore.getItemAsync(KEY)
      .then((v) => {
        if (active && isMode(v)) setModeState(v);
      })
      .catch(() => {});
    SecureStore.getItemAsync(ACCENT_KEY)
      .then((v) => {
        if (active && isAccent(v)) setAccentState(v);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    SecureStore.setItemAsync(KEY, m).catch(() => {});
  };
  const setAccent = (id: string) => {
    setAccentState(id);
    SecureStore.setItemAsync(ACCENT_KEY, id).catch(() => {});
  };

  const value = useMemo(
    () => ({ mode, setMode, accentId, setAccent }),
    [mode, accentId],
  );
  return <ThemeModeContext.Provider value={value}>{children}</ThemeModeContext.Provider>;
}

export function useThemeMode(): ThemeModeValue {
  return useContext(ThemeModeContext);
}
