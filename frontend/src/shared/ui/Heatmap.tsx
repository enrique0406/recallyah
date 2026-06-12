import type { HeatCell } from '@/domain/metrics';

interface Props {
  cells: HeatCell[];
  onToggle?: (day: string) => void;
}

// Color por nivel de intensidad (0 sin nada … 3 completo). Los niveles 1–2 son
// días PARCIALES de hábitos con varias veces/día.
const HEAT = ['var(--heat-0)', 'var(--heat-1)', 'var(--heat-2)', 'var(--heat-3)'];

// Heatmap grande estilo GitHub (§6.4). Tap en celda = marca/desmarca el día.
export default function Heatmap({ cells, onToggle }: Props) {
  return (
    <div className="heat-grid">
      {cells.map((c) => {
        const detail = c.target > 1 ? `${c.count}/${c.target}` : c.done ? 'hecho' : '';
        return (
          <button
            key={c.day}
            className={`heat-cell ${c.isTarget ? '' : 'off-target'} ${c.done ? 'is-done' : ''}`}
            style={{ background: HEAT[c.level] }}
            title={`${c.day}${detail ? ` · ${detail}` : ''}`}
            onClick={() => onToggle?.(c.day)}
            aria-label={`${c.day}${detail ? `, ${detail}` : ', sin marcar'}`}
          />
        );
      })}
    </div>
  );
}
