import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/data/store';
import type { Item } from '@/domain/types';
import {
  currentStreak,
  heatmap,
  todayProgress,
  weeklyTrend,
} from '@/domain/metrics';
import ProgressRing from '@/shared/ui/ProgressRing';
import { Flame } from '@/shared/ui/icons';
import CheckBox from '@/shared/ui/CheckBox';
import TagChip from '@/shared/ui/TagChip';
import { stripTags } from '@/domain/tags';
import SwipeRow from '@/shared/ui/SwipeRow';
import PetZone from '@/features/habits/components/PetZone';
import EmptyMini from '@/shared/ui/EmptyMini';
import { useDoneToday } from '@/shared/hooks/useDoneToday';
import lagarto1 from '@/assets/habitsHeader/lagarto1.png';
import lagarto2 from '@/assets/habitsHeader/lagarto2.png';
import lagarto3 from '@/assets/habitsHeader/lagarto3.png';
import lagarto4 from '@/assets/habitsHeader/lagarto4.png';
import lagarto5 from '@/assets/habitsHeader/lagarto5.png';

// Gecko motivacional del card de progreso: cambia según el % de hoy.
//   sin hábitos → empezar · 100% → ¡todos! · ≥70% buen ritmo ·
//   ≥40% podés mejorar · resto → bajaste el ritmo.
function motivationalGecko(ratio: number, total: number): string {
  if (total === 0) return lagarto1;
  if (ratio >= 1) return lagarto5;
  if (ratio >= 0.7) return lagarto3;
  if (ratio >= 0.4) return lagarto4;
  return lagarto2;
}

export default function HabitsScreen() {
  const items = useStore((s) => s.items);
  const completions = useStore((s) => s.completions);
  const toggleCompletion = useStore((s) => s.toggleCompletion);
  const archiveItem = useStore((s) => s.archiveItem);
  const navigate = useNavigate();

  const habits = useMemo(
    () => items.filter((it) => it.isHabit && !it.archived),
    [items],
  );

  // Progreso y tendencia SOLO de hábitos (no de rutinas).
  const progress = useMemo(() => todayProgress(habits, completions), [habits, completions]);
  const trend = useMemo(() => weeklyTrend(habits, completions), [habits, completions]);
  const doneToday = useDoneToday();

  const activeStreaks = habits.filter((h) => currentStreak(h, completions) > 0).length;

  return (
    <div className="screen">
      <header className="screen-header">
        <div className="screen-title">Hábitos</div>
        <div className="screen-sub">Lo que importa es la constancia.</div>
      </header>

      {/* Zona PROTAGONISTA de la mascota (huevo → incubación → gecko idle). */}
      <PetZone />

      {/* Tarjeta de progreso (SOLO hábitos): siempre visible. */}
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
          src={motivationalGecko(progress.ratio, progress.total)}
          alt=""
          draggable={false}
        />
      </div>

      {habits.length === 0 ? (
        <EmptyMini>
          Todavía no seguís ningún hábito.
          <br />
          Creá una rutina y activá “Seguir como hábito”.
        </EmptyMini>
      ) : (
        <div className="habit-list">
          {habits.map((h) => (
            <SwipeRow
              key={h.id}
              onSwipeRight={() => toggleCompletion(h.id)}
              onSwipeLeft={() => archiveItem(h.id)}
            >
              <HabitRow
                item={h}
                done={doneToday.has(h.id)}
                streak={currentStreak(h, completions)}
                cells={heatmap(h, completions, 14)}
                onToday={() => toggleCompletion(h.id)}
                onOpen={() => navigate(`/habitos/${h.id}`)}
              />
            </SwipeRow>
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
  // Mismo estilo que las tarjetas de la agenda: check a la izquierda + cuerpo
  // con texto y meta-chips. La racha y el heatmap son extras propios de hábitos.
  const tags = item.tags ?? [];
  const displayText = stripTags(item.text) || item.text;
  return (
    <div className="card">
      <CheckBox
        done={done}
        onToggle={onToday}
        label={done ? 'Desmarcar hoy' : 'Palomear hoy'}
      />
      <div className="card-body" onClick={onOpen}>
        <div className={`card-text ${done ? 'done' : ''}`}>{displayText}</div>
        <div className="card-meta">
          <span className="habit-dot">
            <Flame style={{ width: 13, height: 13 }} /> {streak} {streak === 1 ? 'día' : 'días'}
          </span>
          {tags.map((tag) => (
            <TagChip key={tag} tag={tag} />
          ))}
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
    </div>
  );
}
