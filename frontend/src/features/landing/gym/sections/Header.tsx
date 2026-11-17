import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { GymContent } from '../content/types';
import { Button } from '../ui/primitives';
import { useScrolled } from '../ui/hooks';
import { BOARD_URL } from '../contact';
import BoardLogo from './BoardLogo';
import Icon from '../ui/Icon';

// Transparente sobre la portada oscura; al bajar, tarjeta marfil flotante.
// En pantallas angostas las secciones van en un menú desplegable (botón ☰).
export default function Header({ c, waText }: { c: GymContent['nav']; waText: string }) {
  const scrolled = useScrolled(24);
  const [open, setOpen] = useState(false);

  // Con el menú abierto: sin scroll de fondo y Esc lo cierra.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <header className={`gb-header${scrolled ? ' is-scrolled' : ''}${open ? ' is-menu' : ''}`}>
      <div className="gb-header-inner">
        <BoardLogo light={!scrolled && !open} />
        <nav aria-label="Secciones">
          {c.links.map((l) => (
            <a key={l.href} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="gb-header-end">
          <Link to="/" className="gb-header-personas">
            {c.personas}
          </Link>
          <a className="gb-btn gb-btn--gold gb-btn--sm gb-header-login" href={BOARD_URL}>
            <Icon name="user" />
            {c.login}
          </a>
          <Button cta={c.cta} variant={scrolled || open ? 'plum' : 'light'} size="sm" waText={waText} />
          <button
            type="button"
            className="gb-menu-btn"
            aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={open}
            aria-controls="gb-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
        </div>
      </div>

      <div id="gb-menu" className="gb-menu" hidden={!open}>
        <nav aria-label="Menú">
          {c.links.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)}>
              {l.label}
            </a>
          ))}
          <Link to="/" onClick={() => setOpen(false)} className="gb-menu-alt">
            {c.personas}
          </Link>
        </nav>
        <div className="gb-menu-actions">
          <a className="gb-btn gb-btn--gold gb-btn--lg" href={BOARD_URL}>
            <Icon name="user" />
            {c.login}
          </a>
          <Button cta={{ ...c.cta, short: undefined }} variant="plum" size="lg" waText={waText} />
        </div>
      </div>
    </header>
  );
}
