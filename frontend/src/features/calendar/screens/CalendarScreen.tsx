import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useStore } from '@/data/store';
import type { Item, Note, Weekday } from '@/domain/types';
import { extractTags, stripTags } from '@/domain/tags';
import { useTags } from '@/data/tagStore';
import TagChip from '@/shared/ui/TagChip';
import EmptyMini from '@/shared/ui/EmptyMini';
import {
  WEEKDAY_LABELS,
  WEEKDAY_LONG,
  WEEKDAY_ORDER,
  addDays,
  dayKeyToDate,
  startOfWeek,
  toDayKey,
  todayKey,
  weekdayOf,
  timeRange,
  fmtTime,
} from '@/domain/dates';
import { Back, Bell, Clock, Flame, Repeat } from '@/shared/ui/icons';
import CheckBox from '@/shared/ui/CheckBox';

// Escritorio amplio (3 zonas) para el calendario: necesita ancho cómodo.
function useWideCalendar(): boolean {
  const [wide, setWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}

// Franja del día según hora de inicio (sin hora → al final).
function franjaKey(it: Item): 'manana' | 'tarde' | 'noche' | 'sinhora' {
  if (!it.startTime) return 'sinhora';
  const h = parseInt(it.startTime.slice(0, 2), 10);
  if (h < 12) return 'manana';
  if (h < 19) return 'tarde';
  return 'noche';
}
const FRANJAS: { key: ReturnType<typeof franjaKey>; label: string }[] = [
  { key: 'manana', label: 'Mañana' },
  { key: 'tarde', label: 'Tarde' },
  { key: 'noche', label: 'Noche' },
  { key: 'sinhora', label: 'Sin hora' },
];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------------------
// Lógica de PROYECCIÓN (clave): no se guarda un evento por fecha.
//   - Rutina recurrente (tiene days): aparece en cada fecha cuyo weekday esté
//     en days. Editar/borrar la rutina se refleja en todas las fechas.
//   - Evento de fecha fija (sin days): anclado a su día de creación (createdAt).
//     Es la única fecha "fija" del modelo Item; no se duplica nada.
// ---------------------------------------------------------------------------
function hasDays(item: Item): boolean {
  return !!item.days && item.days.length > 0;
}

function eventsForDate(items: Item[], date: Date): Item[] {
  const wd = weekdayOf(date);
  const key = toDayKey(date);
  return items.filter((it) => {
    if (it.archived) return false;
    if (hasDays(it)) return it.days!.includes(wd); // recurrente
    return toDayKey(new Date(it.createdAt)) === key; // fija (createdAt)
  });
}

// Se puede marcar HOY (aunque aún no llegue la hora) y todo el PASADO; solo se
// bloquea el FUTURO (mañana en adelante). Aplica a rutinas y hábitos por igual.
function isLockedDay(selectedKey: string, todayKey: string): boolean {
  return selectedKey > todayKey; // futuro → bloqueado; hoy/pasado → libre
}

function byTime(a: Item, b: Item): number {
  const ta = a.startTime ?? '99:99';
  const tb = b.startTime ?? '99:99';
  if (ta !== tb) return ta < tb ? -1 : 1;
  return a.order - b.order;
}

// "se repite mar y jue"
function recurrenceLabel(days: Weekday[]): string {
  const short = WEEKDAY_ORDER.filter((d) => days.includes(d)).map((d) =>
    WEEKDAY_LONG[d].slice(0, 3).toLowerCase(),
  );
  if (short.length <= 1) return short.join('');
  return `${short.slice(0, -1).join(', ')} y ${short[short.length - 1]}`;
}

// Celdas del mes visible, empezando el lunes de la primera semana y
// completando semanas hasta cubrir todo el mes.
function monthCells(viewMonth: Date): Date[] {
  const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  const start = startOfWeek(first);
  const cells: Date[] = [];
  let cursor = start;
  // 6 semanas cubren cualquier mes; recortamos a 5 si la 6ª sobra.
  for (let i = 0; i < 42; i++) {
    cells.push(cursor);
    cursor = addDays(cursor, 1);
  }
  // Quitar última semana si quedó completamente fuera del mes.
  if (cells[35].getMonth() !== viewMonth.getMonth()) {
    return cells.slice(0, 35);
  }
  return cells;
}

export default function CalendarScreen() {
  const items = useStore((s) => s.items);
  const completions = useStore((s) => s.completions);
  const notes = useStore((s) => s.notes);
  const toggleCompletion = useStore((s) => s.toggleCompletion);
  const navigate = useNavigate();
  const colorOf = useTags((s) => s.colorOf);
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const today = todayKey();
  const [viewMonth, setViewMonth] = useState(() => {
    const d = dayKeyToDate(today);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState<string>(today);
  const lockedDay = isLockedDay(selected, today);

  const active = useMemo(() => items.filter((it) => !it.archived), [items]);
  const habitIds = useMemo(
    () => new Set(active.filter((it) => it.isHabit).map((it) => it.id)),
    [active],
  );

  // Días (DayKey) con al menos un Completion de un hábito → se mantuvo racha.
  const fireDays = useMemo(() => {
    const s = new Set<string>();
    for (const c of completions) if (habitIds.has(c.itemId)) s.add(c.day);
    return s;
  }, [completions, habitIds]);

  const cells = useMemo(() => monthCells(viewMonth), [viewMonth]);
  const reduceMotion = useReducedMotion();

  // Filas (semanas) del mes visible, para dibujar el "río de fuego" por fila.
  const weeks = useMemo(() => {
    const out: Date[][] = [];
    for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
    return out;
  }, [cells]);

  // Tramos de río por semana: runs de días consecutivos con racha (fireDays).
  const riverSegments = (week: Date[]): { start: number; end: number }[] => {
    const segs: { start: number; end: number }[] = [];
    let runStart = -1;
    week.forEach((date, col) => {
      const isRiver = fireDays.has(toDayKey(date));
      if (isRiver && runStart === -1) runStart = col;
      if (!isRiver && runStart !== -1) {
        segs.push({ start: runStart, end: col - 1 });
        runStart = -1;
      }
    });
    if (runStart !== -1) segs.push({ start: runStart, end: 6 });
    return segs;
  };

  const selectedDate = dayKeyToDate(selected);
  const selectedEvents = useMemo(
    () => eventsForDate(active, selectedDate).sort(byTime),
    [active, selected], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const doneOnSelected = useMemo(
    () => new Set(completions.filter((c) => c.day === selected).map((c) => c.itemId)),
    [completions, selected],
  );

  // Tags de toda la app (rutinas + notas), para el filtro del calendario.
  const tagsOfNote = (n: Note): string[] => {
    const s = new Set(extractTags(n.body));
    if (n.tag) s.add(n.tag.toLowerCase());
    return [...s];
  };
  const allTags = useMemo(() => {
    const s = new Set<string>();
    active.forEach((it) => (it.tags ?? []).forEach((t) => s.add(t)));
    notes.forEach((n) => tagsOfNote(n).forEach((t) => s.add(t)));
    return [...s].sort();
  }, [active, notes]);

  // Eventos del día, filtrados por tag si hay uno activo.
  const dayEvents = useMemo(
    () =>
      activeTag
        ? selectedEvents.filter((it) => (it.tags ?? []).includes(activeTag))
        : selectedEvents,
    [selectedEvents, activeTag],
  );
  // Notas que coinciden con el tag activo (filtrables desde el calendario).
  const taggedNotes = useMemo(
    () => (activeTag ? notes.filter((n) => tagsOfNote(n).includes(activeTag)) : []),
    [notes, activeTag],
  );

  const monthLabel = viewMonth.toLocaleDateString('es-CR', {
    month: 'long',
    year: 'numeric',
  });
  const selectedLabel = selectedDate.toLocaleDateString('es-CR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const shiftMonth = (delta: number) =>
    setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));

  const wide = useWideCalendar();

  // Agenda de escritorio: progreso del día + agrupación por franja.
  const dayDone = dayEvents.filter((e) => doneOnSelected.has(e.id)).length;
  const dayTotal = dayEvents.length;
  const dayPct = dayTotal ? Math.round((dayDone / dayTotal) * 100) : 0;
  const dayTitle = `${cap(selectedDate.toLocaleDateString('es-CR', { weekday: 'long' }))} ${selectedDate.getDate()}`;
  const groups = FRANJAS.map((f) => ({
    label: f.label,
    items: dayEvents.filter((it) => franjaKey(it) === f.key),
  })).filter((g) => g.items.length > 0);

  // Calendario del mes — se reutiliza IGUAL en móvil y escritorio.
  const calendarEl = (
    <>
      <div className="cal-monthbar">
        <button className="cal-nav-btn" onClick={() => shiftMonth(-1)} aria-label="Mes anterior">
          <Back />
        </button>
        <div className="cal-monthtitle">{monthLabel}</div>
        <button className="cal-nav-btn" onClick={() => shiftMonth(1)} aria-label="Mes siguiente">
          <Back style={{ transform: 'rotate(180deg)' }} />
        </button>
      </div>

      <div className="cal-weekbar">
        {WEEKDAY_ORDER.map((d, i) => (
          <span key={`h-${d}-${i}`}>{WEEKDAY_LABELS[d]}</span>
        ))}
      </div>

      <div className="cal-grid screen-pad">
        {weeks.map((week, wi) => {
          const segs = riverSegments(week);
          const soloCols = new Set(segs.filter((s) => s.start === s.end).map((s) => s.start));
          return (
            <div className="cal-week" key={wi}>
              {segs
                .filter((seg) => seg.end > seg.start)
                .map((seg) => {
                  const count = seg.end - seg.start + 1;
                  return (
                    <motion.div
                      key={`r${wi}-${seg.start}`}
                      className="cal-river"
                      style={{ gridRow: 1, gridColumn: `${seg.start + 1} / span ${count}` }}
                      layout={!reduceMotion}
                      transition={
                        reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 30 }
                      }
                    />
                  );
                })}

              {week.map((date, col) => {
                const key = toDayKey(date);
                const inMonth = date.getMonth() === viewMonth.getMonth();
                const isToday = key === today;
                const isSelected = key === selected;
                const cellEvents = eventsForDate(active, date);
                const hasEvents = cellEvents.length > 0;
                const isRiver = fireDays.has(key);
                const isSolo = soloCols.has(col);
                return (
                  <button
                    key={key}
                    style={{ gridRow: 1, gridColumn: col + 1 }}
                    className={[
                      'cal-cell',
                      inMonth ? '' : 'cal-out',
                      isRiver ? 'cal-river-day' : '',
                      !isRiver && isToday ? 'cal-today' : '',
                      !isRiver && isSelected ? 'cal-selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => setSelected(key)}
                    aria-label={`${date.getDate()}${hasEvents ? ', con eventos' : ''}${isRiver ? ', racha' : ''}`}
                    aria-pressed={isSelected}
                  >
                    {isRiver && isToday ? (
                      <span className="cal-num cal-today-chip">{date.getDate()}</span>
                    ) : isRiver && isSolo ? (
                      <span className="cal-num cal-river-solo">{date.getDate()}</span>
                    ) : (
                      <span className="cal-num">{date.getDate()}</span>
                    )}
                    {!isRiver && hasEvents && (
                      <span className="cal-marks">
                        <span className="cal-dot" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </>
  );

  // Filtro (escritorio): tags como PUNTO de color + nombre, clicables.
  const filterDesktop = allTags.length > 0 && (
    <div className="cal-filter">
      <h3 className="cal-filter__head">Filtrar</h3>
      <button
        className={`cal-filter__item ${activeTag === null ? 'active' : ''}`}
        onClick={() => setActiveTag(null)}
      >
        <span className="cal-filter__dot cal-filter__dot--all" /> Todos
      </button>
      {allTags.map((t) => (
        <button
          key={t}
          className={`cal-filter__item ${activeTag === t ? 'active' : ''}`}
          onClick={() => setActiveTag((cur) => (cur === t ? null : t))}
        >
          <span className="cal-filter__dot" style={{ background: colorOf(t).value }} /> {t}
        </button>
      ))}
    </div>
  );

  // Agenda (escritorio): eventos en la zona ANCHA, por franja, con aire.
  const agendaDesktop = (
    <div className="cal-agenda">
      <div className="cal-agenda__head">
        <h2 className="cal-agenda__title">{dayTitle}</h2>
        <div className="cal-agenda__sub">
          {dayDone} de {dayTotal} hechos
        </div>
        <div className="cal-agenda__bar">
          <span style={{ width: `${dayPct}%` }} />
        </div>
      </div>

      {dayTotal === 0 ? (
        <EmptyMini>
          {activeTag ? `Nada con #${activeTag} este día.` : 'Nada agendado este día.'}
        </EmptyMini>
      ) : (
        groups.map((g) => (
          <section className="cal-fr" key={g.label}>
            <h3 className="cal-fr__head">{g.label}</h3>
            {g.items.map((it) => {
              const done = doneOnSelected.has(it.id);
              const primary = (it.tags ?? [])[0];
              const tc = primary ? colorOf(primary) : null;
              return (
                <div
                  className={`cal-ev ${tc ? 'tagged' : ''}`}
                  style={tc ? ({ ['--tag-color']: tc.value } as CSSProperties) : undefined}
                  key={it.id}
                >
                  <div className="cal-ev__time">{it.startTime ? fmtTime(it.startTime) : '—'}</div>
                  <CheckBox
                    done={done}
                    disabled={lockedDay}
                    onToggle={() => toggleCompletion(it.id, selected)}
                  />
                  <div className="cal-ev__body">
                    <div className={`cal-ev__name ${done ? 'done' : ''}`}>
                      {stripTags(it.text) || it.text}
                    </div>
                    <div className="cal-ev__meta">
                      {it.startTime && it.endTime && (
                        <span className="cal-ev__range">{timeRange(it.startTime, it.endTime)}</span>
                      )}
                      {it.reminderTime && (
                        <span className="cal-ev__range">
                          <Bell style={{ width: 12, height: 12, verticalAlign: '-2px' }} />{' '}
                          {fmtTime(it.reminderTime)}
                        </span>
                      )}
                      {(it.tags ?? []).map((tag) => (
                        <span className="cal-ev__tag" key={tag}>
                          <span className="cal-ev__dot" style={{ background: colorOf(tag).value }} />#{tag}
                        </span>
                      ))}
                      {hasDays(it) && (
                        <span
                          className="cal-ev__repeat"
                          title={`se repite ${recurrenceLabel(it.days!)}`}
                          aria-label="se repite"
                        >
                          <Repeat />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        ))
      )}

      {activeTag && taggedNotes.length > 0 && (
        <section className="cal-fr">
          <h3 className="cal-fr__head">Notas con #{activeTag}</h3>
          {taggedNotes.map((n) => (
            <button key={n.id} className="cal-ev cal-ev--note" onClick={() => navigate(`/notas/${n.id}`)}>
              <div className="cal-ev__time">—</div>
              <div className="cal-ev__body">
                <div className="cal-ev__name">
                  {n.body.split('\n')[0].replace(/^#+\s*/, '').slice(0, 60) || 'Nota'}
                </div>
              </div>
            </button>
          ))}
        </section>
      )}
    </div>
  );

  return (
    <div className="screen cal-screen">
      {wide ? (
        <div className="cal-desktop">
          <div className="cal-col">
            {calendarEl}
            {filterDesktop}
          </div>
          <div className="cal-mainzone">{agendaDesktop}</div>
        </div>
      ) : (
        <>
          <header className="screen-header">
            <div className="screen-title">Calendario</div>
          </header>

          {calendarEl}

          {allTags.length > 0 && (
            <div className="tagrow">
              <button
                className={`pill ${activeTag === null ? 'active' : ''}`}
                onClick={() => setActiveTag(null)}
              >
                Todos
              </button>
              {allTags.map((t) => (
                <TagChip
                  key={t}
                  tag={t}
                  active={activeTag === t}
                  onClick={() => setActiveTag((cur) => (cur === t ? null : t))}
                />
              ))}
            </div>
          )}

          <div className="cal-day-head">{selectedLabel}</div>

          {dayEvents.length === 0 ? (
            <EmptyMini>
              {activeTag ? `Nada con #${activeTag} este día.` : 'Nada agendado este día.'}
            </EmptyMini>
          ) : (
            <div className="cal-events">
              {dayEvents.map((it) => {
                const done = doneOnSelected.has(it.id);
                const primary = (it.tags ?? [])[0];
                const tc = primary ? colorOf(primary) : null;
                return (
                  <div
                    key={it.id}
                    className={`card ${tc ? 'tagged' : ''}`}
                    style={tc ? ({ ['--tag-color']: tc.value } as CSSProperties) : undefined}
                  >
                    <CheckBox
                      done={done}
                      disabled={lockedDay}
                      onToggle={() => toggleCompletion(it.id, selected)}
                    />
                    <div className="card-body">
                      <div className={`card-text ${done ? 'done' : ''}`}>
                        {stripTags(it.text) || it.text}
                      </div>
                      <div className="card-meta">
                        {it.startTime && (
                          <span className="meta-chip time">
                            <Clock style={{ width: 13, height: 13 }} /> {timeRange(it.startTime, it.endTime)}
                          </span>
                        )}
                        {it.reminderTime && (
                          <span className="meta-chip">
                            <Bell style={{ width: 13, height: 13 }} /> {fmtTime(it.reminderTime)}
                          </span>
                        )}
                        {it.isHabit && (
                          <span className="habit-dot">
                            <Flame style={{ width: 13, height: 13 }} /> hábito
                          </span>
                        )}
                        {(it.tags ?? []).map((tag) => (
                          <TagChip key={tag} tag={tag} />
                        ))}
                      </div>
                      {hasDays(it) && (
                        <div className="cal-recur">se repite {recurrenceLabel(it.days!)}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTag && taggedNotes.length > 0 && (
            <>
              <div className="cal-day-head">Notas con #{activeTag}</div>
              <div className="cal-events">
                {taggedNotes.map((n) => (
                  <button
                    key={n.id}
                    className="card"
                    style={{ textAlign: 'left', width: '100%' }}
                    onClick={() => navigate(`/notas/${n.id}`)}
                  >
                    <div className="card-body">
                      <div className="card-text">
                        {n.body.split('\n')[0].replace(/^#+\s*/, '').slice(0, 60) || 'Nota'}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
