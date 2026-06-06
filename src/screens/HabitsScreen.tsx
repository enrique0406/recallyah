import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../data/store';
import type { Item } from '../domain/types';
import {
  currentStreak,
  heatmap,
  todayProgress,
  weeklyTrend,
} from '../domain/metrics';
import { todayKey } from '../domain/dates';
import ProgressRing from '../components/ProgressRing';
import { Flame } from '../components/icons';
import CheckBox from '../components/CheckBox';
import gecko1 from '../assets/habitosGecko/lagarto-1.png';
import gecko2 from '../assets/habitosGecko/lagarto-2.png';
import gecko3 from '../assets/habitosGecko/lagarto-3.png';
import gecko4 from '../assets/habitosGecko/lagarto-4.png';
import gecko5 from '../assets/habitosGecko/lagarto-5.png';

// El gecko evoluciona según el cumplimiento de hoy (0% -> 100%).
const GECKOS = [gecko1, gecko2, gecko3, gecko4, gecko5];
function geckoFor(ratio: number): string {
  return GECKOS[Math.min(GECKOS.length - 1, Math.floor(ratio * GECKOS.length))];
}

export default function HabitsScreen() {
  const items = useStore((s) => s.items);
  const completions = useStore((s) => s.completions);
  const toggleCompletion = useStore((s) => s.toggleCompletion);
  const navigate = useNavigate();

  const habits = useMemo(
    () => items.filter((it) => it.isHabit && !it.archived),
    [items],
  );

  const progress = useMemo(() => todayProgress(items, completions), [items, completions]);
  const trend = useMemo(() => weeklyTrend(items, completions), [items, completions]);
  const tKey = todayKey();
  const doneToday = useMemo(
    () => new Set(completions.filter((c) => c.day === tKey).map((c) => c.itemId)),
    [completions, tKey],
  );

  const activeStreaks = habits.filter((h) => currentStreak(h, completions) > 0).length;

  return (
    <div className="screen">
      <header className="screen-header">
        <div className="screen-title">Hábitos</div>
        <div className="screen-sub">Lo que importa es la constancia.</div>
      </header>

      {/* Tarjeta de progreso fusionada: anillo + texto + gecko */}
      <div className="progress-card">
        <ProgressRing ratio={progress.ratio} label={`${Math.round(progress.ratio * 100)}%`} />
        <div className="progress-stats">
          <div className="progress-label">Progreso de hoy</div>
          <div className="big">
            {progress.done} de {progress.total} hábitos
          </div>
          <div className="row">
            <Flame style={{ width: 15, height: 15, color: 'var(--flame)' }} />
            {activeStreaks} {activeStreaks === 1 ? 'racha activa' : 'rachas activas'}
          </div>
          <div className="row">
            <TrendArrow trend={trend} />
            {trend === 'up'
              ? 'Vas mejor que la semana pasada'
              : trend === 'down'
                ? 'Bajaste vs la semana pasada'
                : 'Igual que la semana pasada'}
          </div>
        </div>
        <img
          className="progress-gecko"
          src={geckoFor(progress.ratio)}
          alt=""
          aria-hidden="true"
        />
      </div>

      {habits.length === 0 ? (
        <div className="empty-mini">
          Todavía no seguís ningún hábito.
          <br />
          Creá una rutina y activá “Seguir como hábito”.
        </div>
      ) : (
        <div className="habit-list">
          {habits.map((h) => (
            <HabitRow
              key={h.id}
              item={h}
              done={doneToday.has(h.id)}
              streak={currentStreak(h, completions)}
              cells={heatmap(h, completions, 14)}
              onToday={() => toggleCompletion(h.id)}
              onOpen={() => navigate(`/habitos/${h.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function TrendArrow({ trend }: { trend: ReturnType<typeof weeklyTrend> }) {
  if (trend === 'up') return <span className="trend-up">↑</span>;
  if (trend === 'down') return <span className="trend-down">↓</span>;
  return <span>→</span>;
}

interface RowProps {
  item: Item;
  done: boolean;
  streak: number;
  cells: ReturnType<typeof heatmap>;
  onToday: () => void;
  onOpen: () => void;
}

function HabitRow({ item, done, streak, cells, onToday, onOpen }: RowProps) {
  return (
    <div className="habit-row">
      <div className="habit-main" onClick={onOpen}>
        <div className="habit-name">{item.text}</div>
        <div className="habit-streak">
          <Flame style={{ width: 14, height: 14 }} />
          {streak} {streak === 1 ? 'día' : 'días'}
        </div>
        <div className="mini-heat">
          {cells.map((c) => (
            <span
              key={c.day}
              className={`mini-cell ${c.isTarget ? '' : 'off-target'}`}
              style={{ background: c.done ? 'var(--heat-3)' : undefined }}
            />
          ))}
        </div>
      </div>
      <CheckBox
        done={done}
        onToggle={onToday}
        className="habit-today"
        label={done ? 'Desmarcar hoy' : 'Palomear hoy'}
      />
    </div>
  );
}
