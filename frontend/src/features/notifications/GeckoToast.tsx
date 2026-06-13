import { useEffect, useRef, type CSSProperties } from 'react';
import { chirp } from './sound';
import { MESSENGER_SPRITE } from './messengers';
import type { GeckoMessenger } from './types';

// Tarjeta compacta del gecko (diseño aprobado). Gecko de cuerpo entero a la
// izquierda (52px) y tinte de fondo del color del mensajero. En la variante
// `corner` el gecko 'general' cuelga del borde derecho con el cuerpo afuera.
interface GeckoToastProps {
  messenger: GeckoMessenger;
  title: string;
  body: string;
  tag?: string;
  corner?: boolean;
  delay?: number; // stagger en segundos
  sound?: boolean; // chirrido al aparecer
  leaving?: boolean;
  onDismiss?: () => void;
}

export default function GeckoToast({
  messenger,
  title,
  body,
  tag,
  corner = false,
  delay = 0,
  sound = false,
  leaving = false,
  onDismiss,
}: GeckoToastProps) {
  const played = useRef(false);
  const spriteUrl = MESSENGER_SPRITE[messenger];

  useEffect(() => {
    if (!sound || played.current) return;
    played.current = true;
    chirp(delay, 0.95 + Math.random() * 0.15);
  }, [sound, delay]);

  return (
    <div
      className={`gecko-toast c-${messenger}${corner ? ' corner' : ''}${leaving ? ' leaving' : ''}`}
      style={{ ['--d']: `${delay}s` } as CSSProperties}
      role="status"
      onClick={onDismiss}
    >
      {corner ? (
        <div className="gt-corner">
          <img src={spriteUrl} alt="" />
        </div>
      ) : (
        <div className="gt-char">
          <img src={spriteUrl} alt="" />
        </div>
      )}
      <div className="gt-body">
        {tag && <span className="gt-tag">{tag}</span>}
        <div className="gt-top">
          <span>Recallyah</span>
          <span>ahora</span>
        </div>
        <h3>{title}</h3>
        <p>{body}</p>
      </div>
    </div>
  );
}
