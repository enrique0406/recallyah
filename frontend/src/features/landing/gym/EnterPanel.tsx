import { useEffect, useState } from 'react';
import logoMark from '@/assets/landing/logo-mark.webp';
import { ENTER_EVENT } from './goToPanel';

// Capa de la transición al entrar al panel (la dispara goToPanel): fondo oscuro con el logo y una
// barra que se llena mientras se abre Recallyah Board.

/** Capa de la animación: se monta una vez en la página. */
export function EnterOverlay() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const show = () => setOn(true);
    // Si la persona vuelve atrás desde el panel, la capa no debe quedar encima.
    const reset = (ev: PageTransitionEvent) => ev.persisted && setOn(false);
    window.addEventListener(ENTER_EVENT, show);
    window.addEventListener('pageshow', reset);
    return () => {
      window.removeEventListener(ENTER_EVENT, show);
      window.removeEventListener('pageshow', reset);
    };
  }, []);

  return (
    <div className={`gb-enter${on ? ' is-on' : ''}`} role="status" aria-live="polite" aria-hidden={!on}>
      <div className="gb-enter-glow" aria-hidden="true" />
      <div className="gb-enter-card">
        <img src={logoMark} alt="" width={64} height={77} />
        <p>Entrando a su panel…</p>
        <span className="gb-enter-bar" aria-hidden="true">
          <i />
        </span>
      </div>
    </div>
  );
}
