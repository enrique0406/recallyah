import { Link } from 'react-router-dom';
import type { GymContent } from '../content/types';
import { Button } from '../ui/primitives';
import { useScrolled } from '../ui/hooks';
import BoardLogo from './BoardLogo';

// Transparente sobre la portada oscura; al bajar, tarjeta marfil flotante.
export default function Header({ c, waText }: { c: GymContent['nav']; waText: string }) {
  const scrolled = useScrolled(24);
  return (
    <header className={`gb-header${scrolled ? ' is-scrolled' : ''}`}>
      <div className="gb-header-inner">
        <BoardLogo light={!scrolled} />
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
          <Button cta={c.cta} variant={scrolled ? 'plum' : 'light'} size="sm" waText={waText} />
        </div>
      </div>
    </header>
  );
}
