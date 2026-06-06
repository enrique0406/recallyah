import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../data/store';
import type { HabitTargetType, Weekday } from '../domain/types';
import {
  bestStreak,
  consistency30d,
  currentStreak,
  heatmap,
} from '../domain/metrics';
import Heatmap from '../components/Heatmap';
import DayPicker from '../components/DayPicker';
import { Back, Flame } from '../components/icons';

const TARGET_LABELS: Record<HabitTargetType, string> = {
  daily: 'Todos los días',
  days_per_week: 'Días por semana',
  specific_days: 'Días específicos',
};

export default function HabitDetailScreen() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const items = useStore((s) => s.items);
  const completions = useStore((s) => s.completions);
  const updateItem = useStore((s) => s.updateItem);
  const archiveItem = useStore((s) => s.archiveItem);
  const toggleCompletion = useStore((s) => s.toggleCompletion);

  const item = items.find((it) => it.id === id);
  const [span, setSpan] = useState<30 | 90>(30);

  const cells = useMemo(
    () => (item ? heatmap(item, completions, span) : []),
    [item, completions, span],
  );

  if (!item) {
    return (
      <div className="screen">
        <div className="detail-bar">
          <button className="icon-btn" onClick={() => navigate(-1)}>
            <Back />
          </button>
        </div>
        <div className="empty-mini">Este hábito ya no existe.</div>
      </div>
    );
  }

  const target = item.target ?? { type: 'daily' as HabitTargetType };

  return (
    <div className="screen">
      <div className="detail-bar">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Volver">
          <Back />
        </button>
        <div className="spacer" />
      </div>

      <header className="screen-header" style={{ paddingTop: 0 }}>
        <input
          className="screen-title"
          style={{ border: 'none', background: 'transparent', width: '100%', outline: 'none' }}
          value={item.text}
          onChange={(e) => updateItem(item.id, { text: e.target.value })}
        />
        <div className="screen-sub">
          <Flame style={{ width: 14, height: 14, color: 'var(--flame)' }} /> Hábito ·{' '}
          {TARGET_LABELS[target.type]}
        </div>
      </header>

      {/* Stats (§6.4) */}
      <div className="stat-grid">
        <div className="stat-box">
          <div className="v">
            {currentStreak(item, completions)}
            <span className="flame"> 🔥</span>
          </div>
          <div className="k">Racha actual</div>
        </div>
        <div className="stat-box">
          <div className="v">{bestStreak(item, completions)}</div>
          <div className="k">Mejor racha</div>
        </div>
        <div className="stat-box">
          <div className="v">{consistency30d(item, completions)}%</div>
          <div className="k">Consistencia 30d</div>
        </div>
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
        <div className="chip-row">
          {(Object.keys(TARGET_LABELS) as HabitTargetType[]).map((t) => (
            <button
              key={t}
              className={`chip ${target.type === t ? 'on' : ''}`}
              onClick={() =>
                updateItem(item.id, {
                  target:
                    t === 'days_per_week'
                      ? { type: t, count: target.count ?? 3 }
                      : t === 'specific_days'
                        ? { type: t, days: target.days ?? [] }
                        : { type: 'daily' },
                })
              }
            >
              {TARGET_LABELS[t]}
            </button>
          ))}
        </div>
        {target.type === 'days_per_week' && (
          <div className="chip-row" style={{ marginTop: 10 }}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <button
                key={n}
                className={`chip ${target.count === n ? 'on' : ''}`}
                onClick={() => updateItem(item.id, { target: { type: 'days_per_week', count: n } })}
              >
                {n}×
              </button>
            ))}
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

      <div className="section">
        <button
          className="btn-ghost"
          onClick={() => {
            updateItem(item.id, { isHabit: false });
            navigate(-1);
          }}
        >
          Dejar de seguir como hábito
        </button>
        <button
          className="btn-ghost danger-text"
          onClick={() => {
            archiveItem(item.id);
            navigate(-1);
          }}
        >
          Archivar / pausar
        </button>
      </div>
    </div>
  );
}
