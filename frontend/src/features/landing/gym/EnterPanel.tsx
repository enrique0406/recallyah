import { useEffect, useState } from 'react';
import { ENTER_EVENT } from './goToPanel';

// Transición al entrar al panel (la dispara goToPanel): la landing se funde hacia una pantalla con la
// misma forma que el login de Recallyah Board (oscuro a la izquierda, claro a la derecha), así el login
// aparece sin saltos al cargar. Sin logo, textos ni movimiento.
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

  return <div className={`gb-enter${on ? ' is-on' : ''}`} aria-hidden="true" />;
}
