/* eslint-disable react-refresh/only-export-components -- provider + su hook, patrón habitual de contexto */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DEFAULT_LANG, isLang, type Lang } from './language';
import appI18n, { toAppLanguage } from './appI18n';

// Idioma del sitio público (landing + legal). Deliberadamente separado del resto
// de la app, que sigue siendo solo en español: esto NO decide el idioma de
// Rutinas/Hábitos/Notas, solo el de las páginas que ve alguien sin cuenta.
const STORAGE_KEY = 'recallyah:lang';

function detectInitialLang(searchLang: string | null): Lang {
  if (isLang(searchLang)) return searchLang;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isLang(stored)) return stored;
  } catch {
    /* localStorage puede fallar en modo privado; seguimos sin persistencia */
  }
  const nav = navigator.language?.slice(0, 2).toLowerCase();
  if (isLang(nav)) return nav;
  return DEFAULT_LANG;
}

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [searchParams, setSearchParams] = useSearchParams();
  // El ?lang= de la URL (link compartido) manda en el primer render; después,
  // el estado vive en React y `setLang` es la única forma de tocar la URL —
  // así evitamos un efecto que sincronice de vuelta URL → estado.
  const [lang, setLangState] = useState<Lang>(() => detectInitialLang(searchParams.get('lang')));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
    // Un solo idioma para todo: la landing y las legales (este contexto) y la app (i18next).
    void appI18n.changeLanguage(toAppLanguage(lang));
  }, [lang]);

  const setLang = useCallback(
    (next: Lang) => {
      setLangState(next);
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev);
          if (next === DEFAULT_LANG) {
            params.delete('lang');
          } else {
            params.set('lang', next);
          }
          return params;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage debe usarse dentro de <LanguageProvider>');
  return ctx;
}
