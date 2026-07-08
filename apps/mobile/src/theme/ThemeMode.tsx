import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as SecureStore from "expo-secure-store";

export type ThemeMode = "light" | "dark" | "system";

const KEY = "recallyah.themeMode";
const isMode = (v: unknown): v is ThemeMode => v === "light" || v === "dark" || v === "system";

interface ThemeModeValue {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
}

// Default seguro: si algún consumidor llama useThemeMode fuera del provider (p.ej.
// el propio RootLayout antes de montarlo), cae a "system" y la app sigue igual que
// antes (esquema del SO). Así el override es puramente aditivo.
const ThemeModeContext = createContext<ThemeModeValue>({ mode: "system", setMode: () => {} });

// Preferencia de tema (claro/oscuro/sistema) persistida en el llavero. La lee
// useTheme para resolver el esquema final. "system" = seguir al SO.
export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("system");

  // Hidrata la preferencia guardada al arrancar (async; hasta que resuelve, usa
  // "system", que es el comportamiento previo).
  useEffect(() => {
    let active = true;
    SecureStore.getItemAsync(KEY)
      .then((v) => {
        if (active && isMode(v)) setModeState(v);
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

  const value = useMemo(() => ({ mode, setMode }), [mode]);
  return <ThemeModeContext.Provider value={value}>{children}</ThemeModeContext.Provider>;
}

export function useThemeMode(): ThemeModeValue {
  return useContext(ThemeModeContext);
}
