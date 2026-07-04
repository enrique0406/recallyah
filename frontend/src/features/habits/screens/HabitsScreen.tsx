import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/data/store';
import { useHabitDrawer } from '@/data/habitDrawer';
import type { Item } from '@/domain/types';
import {
  completionCountOf,
  currentStreak,
  heatmap,
  todayProgress,
  weeklyTrend,
} from '@/domain/metrics';
import { timesPerDayOf } from '@/domain/lens';
import { todayKey } from '@/domain/dates';
import { useTags } from '@/data/tagStore';
import { tagBackgroundStyle } from '@/shared/tagBg';
import { useCompleteCheck } from '@/shared/hooks/useCompleteCheck';
import { playRemove } from '@/data/sound';
import ProgressRing from '@/shared/ui/ProgressRing';
import { Flame } from '@/shared/ui/icons';
import CountCheck from '@/shared/ui/CountCheck';
import TagChip from '@/shared/ui/TagChip';
import { stripTags } from '@/domain/tags';
import SwipeRow from '@/shared/ui/SwipeRow';
import PetZone from '@/features/habits/components/PetZone';
import EmptyMini from '@/shared/ui/EmptyMini';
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
  const archiveItem = useStore((s) => s.archiveItem);
  const colorOf = useTags((s) => s.colorOf);
  const completeCheck = useCompleteCheck();
  const openDrawer = useHabitDrawer((s) => s.open);
  const navigate = useNavigate();

  // Detalle del hábito: en ESCRITORIO (>=768px, igual breakpoint que la barra
  // lateral) abre el panel lateral; en MÓVIL navega a la pantalla completa
  // (como antes), en vez de deslizar un sidebar desde la derecha.
  const openDetail = (id: string) => {
    if (window.matchMedia('(min-width: 768px)').matches) openDrawer(id);
    else navigate(`/habitos/${id}`);
  };

  const habits = useMemo(
    () => items.filter((it) => it.isHabit && !it.archived),
    [items],
  );

  // Progreso y tendencia SOLO de hábitos (no de rutinas).
  const progress = useMemo(() => todayProgress(habits, completions), [habits, completions]);
  const trend = useMemo(() => weeklyTrend(habits, completions), [habits, completions]);
  const today = todayKey();

  const activeStreaks = habits.filter((h) => currentStreak(h, completions) > 0).length;

  return (
    <div className="screen">
      <header className="screen-header">
        <div className="screen-title">Hábitos</div>
        <div className="screen-sub">Lo que importa es la constancia.</div>
      </header>

      {/* Escritorio/tablet ancho: 2 columnas — IZQUIERDA el gecko + la tarjeta de
          progreso apilados; DERECHA los eventos (hábitos). En móvil se apila
          todo en orden: gecko, progreso y lista. */}
      <div className="habit-desktop">
      <div className="habit-side">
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
      </div>

      <div className="habit-main">
      {habits.length === 0 ? (
        <EmptyMini>
          Todavía no seguís ningún hábito.
          <br />
          Creá una rutina y activá “Seguir como hábito”.
        </EmptyMini>
      ) : (
        <div className="habit-list">
          {habits.map((h) => {
            const target = timesPerDayOf(h);
            const count = completionCountOf(h.id, today, completions);
            return (
              <SwipeRow
                key={h.id}
                onSwipeRight={() => completeCheck(h, today)}
                onSwipeLeft={() => {
                  playRemove(); // sonido de quitar al archivar/eliminar el evento
                  archiveItem(h.id);
                }}
              >
                <HabitRow
                  item={h}
                  done={count >= target}
                  streak={currentStreak(h, completions)}
                  cells={heatmap(h, completions, 14)}
                  count={count}
                  target={target}
                  tagColors={(h.tags ?? []).map((t) => colorOf(t).value)}
                  onOpen={() => openDetail(h.id)}
                  onCheck={() => completeCheck(h)}
                />
              </SwipeRow>
            );
          })}
        </div>
      )}
      </div>
      </div>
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
  count: number;
  target: number;
  tagColors: string[];
  onOpen: () => void;
  onCheck: () => void;
}

function HabitRow({ item, done, streak, cells, count, target, tagColors, onOpen, onCheck }: RowProps) {
  // Check a la izquierda + cuerpo con texto y meta-chips. El CHECK abre el
  // medio-modal de completado (registra la 1ª vez + sonido); el cuerpo abre el
  // detalle con los avances. El check es el mismo para 1 o varias veces/día.
  const tags = item.tags ?? [];
  const displayText = stripTags(item.text) || item.text;
  const cardStyle = tagBackgroundStyle(tagColors);
  return (
    <div className={`card ${cardStyle ? 'is-tagged' : ''}`} style={cardStyle}>
      <CountCheck count={count} target={target} onOpen={onCheck} />
      <div className="card-body" onClick={onOpen}>
        <div className={`card-text ${done ? 'done' : ''}`}>{displayText}</div>
        <div className="card-meta">
          {target > 1 && (
            <span className={`habit-times ${done ? 'is-done' : ''}`}>
              {count}/{target}
            </span>
          )}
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
              style={{ background: c.level ? `var(--heat-${c.level})` : undefined }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
