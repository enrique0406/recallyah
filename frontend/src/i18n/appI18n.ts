import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Lang } from './language';

// Traducciones de la APP (no de la landing ni de las páginas legales, que tienen
// las suyas). Son una COPIA de las de la app móvil
// (recallyah-mono/apps/mobile/src/i18n/locales): la web y la app tienen que decir
// lo mismo. Si se cambia un texto en una, copiarlo a la otra.
import es from './locales/es';
import en from './locales/en';
import ptBR from './locales/pt-BR';
import fr from './locales/fr';
import de from './locales/de';

// El selector de la web usa 'pt'; las traducciones de la app usan 'pt-BR'.
export function toAppLanguage(lang: Lang): string {
  return lang === 'pt' ? 'pt-BR' : lang;
}

function initialLanguage(): string {
  try {
    const stored = localStorage.getItem('recallyah:lang');
    if (stored) return toAppLanguage(stored as Lang);
  } catch {
    /* sin storage: idioma del navegador */
  }
  const nav = navigator.language?.slice(0, 2).toLowerCase();
  return nav === 'pt' ? 'pt-BR' : ['es', 'en', 'fr', 'de'].includes(nav) ? nav : 'es';
}

void i18n.use(initReactI18next).init({
  resources: {
    es: { translation: es },
    en: { translation: en },
    'pt-BR': { translation: ptBR },
    fr: { translation: fr },
    de: { translation: de },
  },
  lng: initialLanguage(),
  fallbackLng: 'es',
  interpolation: { escapeValue: false },
  returnNull: false,
});

// Locale BCP-47 para Intl/toLocaleDateString (igual que la app): la clave de
// i18next no basta, hace falta la región para que mes y día salgan bien.
const INTL_LOCALE: Record<string, string> = {
  es: 'es-419',
  en: 'en-US',
  'pt-BR': 'pt-BR',
  fr: 'fr-FR',
  de: 'de-DE',
};
export function intlLocale(): string {
  return INTL_LOCALE[i18n.language] ?? 'es-419';
}

export default i18n;
