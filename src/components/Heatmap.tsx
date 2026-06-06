import type { HeatCell } from '../domain/metrics';

interface Props {
  cells: HeatCell[];
  onToggle?: (day: string) => void;
}

// Heatmap grande estilo GitHub (§6.4). Tap en celda = marca/desmarca el día.
export default function Heatmap({ cells, onToggle }: Props) {
  return (
    <div className="heat-grid">
      {cells.map((c) => (
        <button
          key={c.day}
          className={`heat-cell ${c.isTarget ? '' : 'off-target'}`}
          style={{ background: c.done ? 'var(--heat-3)' : undefined }}
          title={`${c.day}${c.done ? ' · hecho' : ''}`}
          onClick={() => onToggle?.(c.day)}
          aria-label={`${c.day}${c.done ? ', hecho' : ', sin marcar'}`}
        />
      ))}
    </div>
  );
}
