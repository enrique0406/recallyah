import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import * as Localization from "expo-localization";

import es from "./locales/es";
import en from "./locales/en";
import ptBR from "./locales/pt-BR";
import fr from "./locales/fr";
import de from "./locales/de";

// Español (es-419) es el idioma por defecto y el fallback: si un idioma del
// dispositivo no está soportado, la app cae acá.
export const SUPPORTED_LANGUAGES = ["es", "en", "pt-BR", "fr", "de"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: SupportedLanguage = "es";

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  es: "Español",
  en: "English",
  "pt-BR": "Português",
  fr: "Français",
  de: "Deutsch",
};

// Mapea el idioma del SO a uno soportado. Portugués: solo tenemos la variante
// de Brasil, así que cualquier "pt-*" cae ahí. Cualquier otro código no
// soportado cae en español (fallback pedido explícitamente).
export function resolveDeviceLanguage(): SupportedLanguage {
  const locales = Localization.getLocales();
  for (const locale of locales) {
    const code = locale.languageCode?.toLowerCase();
    if (code === "pt") return "pt-BR";
    if (code && (SUPPORTED_LANGUAGES as readonly string[]).includes(code)) {
      return code as SupportedLanguage;
    }
  }
  return DEFAULT_LANGUAGE;
}

const resources = {
  es: { translation: es },
  en: { translation: en },
  "pt-BR": { translation: ptBR },
  fr: { translation: fr },
  de: { translation: de },
};

void i18n.use(initReactI18next).init({
  resources,
  lng: DEFAULT_LANGUAGE, // español primero (Oscar, 17 oct): ya no se toma del idioma del teléfono
  fallbackLng: DEFAULT_LANGUAGE,
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
