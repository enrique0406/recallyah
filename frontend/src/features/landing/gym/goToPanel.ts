import type { MouseEvent } from 'react';
import { BOARD_URL } from './contact';

// Al pulsar "Iniciar sesión": avisa a <EnterOverlay /> para que anime y, pasado el tiempo de la
// animación, abre Recallyah Board. Con Ctrl/Cmd/Mayús o botón del medio se comporta como un
// enlace normal (por ejemplo, abrir en otra pestaña).

export const ENTER_EVENT = 'gb-enter-panel';
const DURATION_MS = 950;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function goToPanel(e: MouseEvent<HTMLAnchorElement>) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  window.dispatchEvent(new Event(ENTER_EVENT));
  window.setTimeout(() => window.location.assign(BOARD_URL), reducedMotion() ? 0 : DURATION_MS);
}
