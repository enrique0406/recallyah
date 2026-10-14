import { useMemo, useState } from 'react';
import { useStore } from '@/data/store';
import type { HabitTargetType, Item, Weekday } from '@/domain/types';
import { heatmap } from '@/domain/metrics';
import { useItemMetrics } from '@/data/useMetrics';
import Heatmap from '@/shared/ui/Heatmap';
import DayPicker from '@/shared/ui/DayPicker';
import StatBox from '@/shared/ui/StatBox';
import ChipRow from '@/shared/ui/ChipRow';
import TagPicker from '@/features/routines/components/TagPicker';
import { Flame } from '@/shared/ui/icons';

const TARGET_LABELS: Record<HabitTargetType, string> = {
  daily: 'Todos los días',
  days_per_week: 'Días por semana',
  specific_days: 'Días específicos',
};

// Contenido del detalle de un hábito (una columna). Se reutiliza en la pantalla
// completa (deep-link) y en el panel lateral. `onClose` lo llaman las acciones
// (dejar de seguir / archivar) para cerrar el contenedor.
export default function HabitDetailContent({
  item,
  onClose,
}: {
  item: Item;
  onClose: () => void;
}) {
  const completions = useStore((s) => s.completions);
  const updateItem = useStore((s) => s.updateItem);
  const setItemTags = useStore((s) => s.setItemTags);
  const archiveItem = useStore((s) => s.archiveItem);
  const toggleCompletion = useStore((s) => s.toggleCompletion);

  const [span, setSpan] = useState<30 | 90>(30);
  const metrics = useItemMetrics(item);
  const cells = useMemo(() => heatmap(item, completions, span), [item, completions, span]);

  const target = item.target ?? { type: 'daily' as HabitTargetType };

  return (
    <>
      <header className="screen-header" style={{ paddingTop: 0 }}>
        <input
          className="screen-title"
          style={{ border: 'none', background: 'transparent', width: '100%', outline: 'none' }}
          value={item.text}
          onChange={(e) => updateItem(item.id, { text: e.target.value })}
          aria-label="Nombre del hábito"
        />
        <div className="screen-sub">
          <Flame style={{ width: 14, height: 14, color: 'var(--flame)' }} /> Hábito ·{' '}
          {TARGET_LABELS[target.type]}
        </div>
      </header>

      {/* Stats (§6.4) */}
      <div className="stat-grid">
        <StatBox
          value={metrics.currentStreak}
          suffix={<Flame className="flame" style={{ width: 16, height: 16 }} />}
          label="Racha actual"
        />
        <StatBox value={metrics.bestStreak} label="Mejor racha" />
        <StatBox value={`${metrics.consistency30d}%`} label="Consistencia 30d" />
      </div>

      {/* Heatmap grande */}
      <div className="section">
        <h4 style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Mapa de calor</span>
          <span>
            <button
              className={`pill ${span === 30 ? 'active' : ''}`}
              style={{ padding: '2px 10px', marginRight: 6 }}
              onClick={() => setSpan(30)}
            >
              30d
            </button>
            <button
              className={`pill ${span === 90 ? 'active' : ''}`}
              style={{ padding: '2px 10px' }}
              onClick={() => setSpan(90)}
            >
              90d
            </button>
          </span>
        </h4>
        <Heatmap cells={cells} onToggle={(day) => toggleCompletion(item.id, day)} />
        <div className="screen-sub" style={{ marginTop: 10 }}>
          Tocá una celda para corregir un día.
        </div>
      </div>

      {/* Editar target */}
      <div className="section">
        <h4>Objetivo</h4>
        <ChipRow
          options={(Object.keys(TARGET_LABELS) as HabitTargetType[]).map((t) => ({
            value: t,
            label: TARGET_LABELS[t],
          }))}
          selected={target.type}
          onSelect={(t) =>
            updateItem(item.id, {
              target:
                t === 'days_per_week'
                  ? { type: t, count: target.count ?? 3 }
                  : t === 'specific_days'
                    ? { type: t, days: target.days ?? [] }
                    : { type: 'daily' },
            })
          }
        />
        {target.type === 'days_per_week' && (
          <div style={{ marginTop: 10 }}>
            <ChipRow
              options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: n, label: `${n}×` }))}
              selected={target.count ?? 0}
              onSelect={(n) => updateItem(item.id, { target: { type: 'days_per_week', count: n } })}
            />
          </div>
        )}
        {target.type === 'specific_days' && (
          <div style={{ marginTop: 10 }}>
            <DayPicker
              value={target.days ?? []}
              onChange={(days: Weekday[]) =>
                updateItem(item.id, { target: { type: 'specific_days', days } })
              }
            />
          </div>
        )}
      </div>

      {/* Editar etiquetas */}
      <div className="section">
        <h4>Etiquetas</h4>
        <TagPicker selected={item.tags ?? []} onChange={(names) => setItemTags(item.id, names)} />
      </div>

      <div className="section">
        <button
          className="btn-ghost"
          onClick={() => {
            updateItem(item.id, { isHabit: false });
            onClose();
          }}
        >
          Dejar de seguir como hábito
        </button>
        <button
          className="btn-ghost danger-text"
          onClick={() => {
            archiveItem(item.id);
            onClose();
          }}
        >
          Archivar / pausar
        </button>
      </div>
    </>
  );
}
