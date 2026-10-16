import { tapHaptic } from '@/data/haptics';
import i18n from '@/i18n/appI18n';

// Botón CONTADOR para hábitos de varias veces/día: anillo SEGMENTADO tipo
// "activity ring" que muestra el avance (X de N segmentos) con el número/▼check
// al centro. Al tocarlo ABRE el medio-modal (+ / −). Se usa en Hábitos y Rutinas.
export default function CountCheck({
  count,
  target,
  onOpen,
  disabled = false,
}: {
  count: number;
  target: number;
  onOpen: () => void;
  disabled?: boolean;
}) {
  const done = count >= target;

  const SIZE = 36;
  const STROKE = 4.5;
  const r = (SIZE - STROKE) / 2;
  const C = 2 * Math.PI * r;
  const n = Math.max(1, target);
  const filled = Math.min(Math.max(0, count), n);
  const multi = n > 1;

  // 1 vez/día → aro CONTINUO (checkbox). Varias → SEGMENTADO (un arco por vez):
  // dash = arco lleno, gap = separación; el relleno dibuja solo los primeros
  // `filled` segmentos (patrón + gap final que tapa el resto).
  const seg = C / n;
  const gap = multi ? Math.min(3.2, seg * 0.3) : 0;
  const dash = Math.max(0.5, seg - gap);
  const trackDash = multi ? `${dash} ${gap}` : 'none';
  const fillDash = multi
    ? (filled > 0 ? Array.from({ length: filled }, () => `${dash} ${gap}`).join(' ') : '0') +
      ` 0 ${C}`
    : `${C * (filled / n)} ${C}`;
  const discR = r - STROKE / 2 - 0.5;

  const handle = (e: React.MouseEvent) => {
    e.stopPropagation(); // que el click NO dispare la navegación del cuerpo
    if (disabled) return;
    tapHaptic();
    onOpen();
  };

  return (
    <button
      className={`countcheck ${done ? 'on' : ''} ${disabled ? 'is-locked' : ''}`.trim()}
      onClick={handle}
      disabled={disabled}
      aria-label={i18n.t('habits.countCheck.a11y', { count, target })}
      title={`${count}/${target}`}
    >
      <svg className="countcheck__svg" viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
        <circle className="countcheck__disc" cx={SIZE / 2} cy={SIZE / 2} r={discR} />
        <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
          <circle
            className="countcheck__track"
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={r}
            fill="none"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={trackDash}
          />
          <circle
            className="countcheck__fill"
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={r}
            fill="none"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={fillDash}
          />
        </g>
      </svg>
      {done ? (
        <svg className="countcheck__tick" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M5 12.6l4.4 4.4L19 7.4"
            stroke="currentColor"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : multi ? (
        <span className="countcheck__num">{count}</span>
      ) : null}
    </button>
  );
}
