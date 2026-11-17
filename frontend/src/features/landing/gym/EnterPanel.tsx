import { useEffect, useState } from 'react';
import logoMark from '@/assets/landing/logo-mark.webp';
import { ENTER_EVENT } from './goToPanel';

// Capa de la transición al entrar al panel (la dispara goToPanel): un desvanecido suave a oscuro con
// el isotipo, sin textos ni movimiento, mientras se abre Recallyah Board.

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
    <div className={`gb-enter${on ? ' is-on' : ''}`} aria-hidden="true">
      <img className="gb-enter-logo" src={logoMark} alt="" width={64} height={77} />
    </div>
  );
}
