interface Props {
  ratio: number; // 0..1
  size?: number;
  stroke?: number;
  label: string;
}

// Anillo de progreso para "cumplimiento de hoy" (§6.3).
export default function ProgressRing({ ratio, size = 84, stroke = 9, label }: Props) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, ratio));
  const offset = c * (1 - clamped);
  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      {/* viewBox para que el anillo escale si el CSS agranda .ring-wrap (p. ej.
          en escritorio). Sin viewBox, el SVG quedaba clavado en `size` px. */}
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--surface-2)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--brand)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
      </svg>
      <div className="ring-label">{label}</div>
    </div>
  );
}
