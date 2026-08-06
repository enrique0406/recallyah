import { useEffect, useRef, useState } from 'react';
import { Globe } from '@/shared/ui/icons';
import { useLanguage } from './LanguageContext';
import { LANGUAGES } from './language';
import './language-switcher.css';

/**
 * Ícono de idioma para el sitio público (landing + legal). `variant="dark"` es
 * para fondos oscuros/de color (el header del landing); `variant="light"` para
 * las barras claras de las pantallas legales dentro de la app.
 */
export default function LanguageSwitcher({ variant = 'dark' }: { variant?: 'dark' | 'light' }) {
  const { lang, setLang } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={`lang-switcher lang-switcher--${variant}`} ref={rootRef}>
      <button
        type="button"
        className="lang-switcher-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Idioma: ${current.label}`}
        onClick={() => setOpen((v) => !v)}
      >
        <Globe size={17} aria-hidden="true" />
        <span className="lang-switcher-code">{current.short}</span>
      </button>
      {open && (
        <ul className="lang-switcher-menu" role="menu">
          {LANGUAGES.map((l) => (
            <li key={l.code} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={l.code === lang}
                className={`lang-switcher-item ${l.code === lang ? 'is-active' : ''}`}
                onClick={() => {
                  setLang(l.code);
                  setOpen(false);
                }}
              >
                {l.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
