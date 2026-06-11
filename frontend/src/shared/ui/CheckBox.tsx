import { useRef, useState } from 'react';
import { playToggle } from '@/data/sound';

// Checkbox CIRCULAR: vacío = aro; hecho = círculo lleno con un check que se
// dibuja. Mantiene la animación de "explosión" + sonido. Misma lógica de toggle.
export default function CheckBox({
  done,
  onToggle,
  className = '',
  label,
  disabled = false,
}: {
  done: boolean;
  onToggle: () => void;
  className?: string;
  label?: string;
  disabled?: boolean;
}) {
  const [boom, setBoom] = useState(false);
  const timer = useRef<number | null>(null);

  const handle = () => {
    if (disabled) return;
    const next = !done;
    onToggle();
    playToggle(next);
    if (next) {
      // Golpe de dopamina al completar: vibración corta (si el dispositivo la
      // soporta) sincronizada con el sonido y la explosión. Solo al palomear.
      if ('vibrate' in navigator) navigator.vibrate(20);
      setBoom(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setBoom(false), 520);
    }
  };

  return (
    <button
      className={`check ${done ? 'on' : ''} ${boom ? 'boom' : ''} ${disabled ? 'is-locked' : ''} ${className}`.trim()}
      onClick={handle}
      disabled={disabled}
      aria-pressed={done}
      aria-label={
        disabled ? 'No se puede marcar un día futuro' : (label ?? (done ? 'Desmarcar' : 'Palomear'))
      }
      title={disabled ? 'No podés marcar eventos de un día que aún no llega' : undefined}
    >
      <span className="check__burst" aria-hidden="true" />
      <svg className="check__tick" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M5 12.6l4.4 4.4L19 7.4"
          pathLength="1"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
