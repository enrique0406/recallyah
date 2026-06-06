import { useRef, useState } from 'react';
import { playToggle } from '../data/sound';

// Checkbox CIRCULAR: vacío = aro; hecho = círculo lleno (sin palomita).
// Mantiene la animación de "explosión" + sonido. Misma lógica de toggle.
export default function CheckBox({
  done,
  onToggle,
  className = '',
  label,
}: {
  done: boolean;
  onToggle: () => void;
  className?: string;
  label?: string;
}) {
  const [boom, setBoom] = useState(false);
  const timer = useRef<number | null>(null);

  const handle = () => {
    const next = !done;
    onToggle();
    playToggle(next);
    if (next) {
      setBoom(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setBoom(false), 520);
    }
  };

  return (
    <button
      className={`check ${done ? 'on' : ''} ${boom ? 'boom' : ''} ${className}`.trim()}
      onClick={handle}
      aria-pressed={done}
      aria-label={label ?? (done ? 'Desmarcar' : 'Palomear')}
    >
      <span className="check__burst" aria-hidden="true" />
    </button>
  );
}
