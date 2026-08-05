import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";
import i18n, {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  resolveDeviceLanguage,
  type SupportedLanguage,
} from "./config";

export const LANGUAGE_STORAGE_KEY = "recallyah.language";
const KEY = LANGUAGE_STORAGE_KEY;
const isLanguage = (v: unknown): v is SupportedLanguage =>
  typeof v === "string" && (SUPPORTED_LANGUAGES as readonly string[]).includes(v);

interface LanguageValue {
  /** Idioma activo (detectado del SO o elegido a mano). */
  language: SupportedLanguage;
  /** true si el usuario lo eligió a mano; false si sigue al idioma del SO. */
  isManual: boolean;
  setLanguage: (lang: SupportedLanguage) => void;
  /** Vuelve a seguir el idioma del SO (borra el override manual). */
  followDevice: () => void;
}

const LanguageContext = createContext<LanguageValue>({
  language: DEFAULT_LANGUAGE,
  isManual: false,
  setLanguage: () => {},
  followDevice: () => {},
});

// Idioma de la app: por defecto sigue al del sistema operativo (con fallback a
// español si no está soportado, ver resolveDeviceLanguage). El usuario puede
// forzar uno a mano desde Ajustes; ese override se guarda en el llavero, igual
// que el modo de tema (ver ThemeMode.tsx).
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>(i18n.language as SupportedLanguage);
  const [isManual, setIsManual] = useState(false);

  useEffect(() => {
    let active = true;
    SecureStore.getItemAsync(KEY)
      .then((saved) => {
        if (!active || !isLanguage(saved)) return;
        setIsManual(true);
        setLanguageState(saved);
        void i18n.changeLanguage(saved);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const setLanguage = (lang: SupportedLanguage) => {
    setIsManual(true);
    setLanguageState(lang);
    void i18n.changeLanguage(lang);
    SecureStore.setItemAsync(KEY, lang).catch(() => {});
  };

  const followDevice = () => {
    const detected = resolveDeviceLanguage();
    setIsManual(false);
    setLanguageState(detected);
    void i18n.changeLanguage(detected);
    SecureStore.deleteItemAsync(KEY).catch(() => {});
  };

  const value = useMemo(
    () => ({ language, isManual, setLanguage, followDevice }),
    [language, isManual],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageValue {
  return useContext(LanguageContext);
}
