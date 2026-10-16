import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, useReducedMotion } from 'framer-motion';
import { useStore } from '@/data/store';
import type { Item, Note } from '@/domain/types';
import { extractTags, stripTags } from '@/domain/tags';
import { byTime, isScheduledOn, timesPerDayOf } from '@/domain/lens';
import { completionCountOf } from '@/domain/metrics';
import { useCompleteCheck } from '@/shared/hooks/useCompleteCheck';
import { useTags } from '@/data/tagStore';
import TagChip from '@/shared/ui/TagChip';
import EmptyMini from '@/shared/ui/EmptyMini';
import {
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
import { Back, Bell, Calendar, Clock, Flame, Plus, Repeat } from '@/shared/ui/icons';
import EventSheet from '@/features/calendar/components/EventSheet';
import { tagBackgroundStyle } from '@/shared/tagBg';
import { groupByDaypart } from '@/domain/dayparts';
import { intlLocale } from '@/i18n/appI18n';
import { recurrenceLabel, weekdayShort } from '@/shared/utils/dateFormatters';
import CountCheck from '@/shared/ui/CountCheck';
import SwipeRow from '@/shared/ui/SwipeRow';
import { playRemove } from '@/data/sound';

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

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------------------
// Lógica de PROYECCIÓN (clave): no se guarda un evento por fecha. Usa EL MISMO
// criterio que Rutinas "Hoy" (isScheduledOn) para que ambos coincidan:
//   - Con days: aparece en cada fecha cuyo weekday esté en days.
//   - Sin days: aplica TODOS los días (tarea/rutina diaria).
// Antes, el calendario anclaba los ítems sin days a su createdAt, así que un
// evento diario creado otro día NO salía hoy → de ahí el bug "tengo 5 eventos
// y el calendario no me muestra ninguno".
// ---------------------------------------------------------------------------
function hasDays(item: Item): boolean {
  return !!item.days && item.days.length > 0;
}

function eventsForDate(items: Item[], date: Date): Item[] {
  const wd = weekdayOf(date);
  const key = toDayKey(date);
  return items.filter((it) => {
    if (it.archived) return false;
    // Evento de fecha fija: aparece SOLO en su día (no se proyecta por weekday).
    if (it.date) return it.date === key;
    // Rutina/hábito: misma proyección que "Hoy" de Rutinas.
    return isScheduledOn(it, wd);
  });
}

// Se puede marcar HOY (aunque aún no llegue la hora) y todo el PASADO; solo se
// bloquea el FUTURO (mañana en adelante). Aplica a rutinas y hábitos por igual.
function isLockedDay(selectedKey: string, todayKey: string): boolean {
  return selectedKey > todayKey; // futuro → bloqueado; hoy/pasado → libre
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
  const { t } = useTranslation();
  const items = useStore((s) => s.items);
  const completions = useStore((s) => s.completions);
  const notes = useStore((s) => s.notes);
  const archiveItem = useStore((s) => s.archiveItem);
  const addItem = useStore((s) => s.addItem);
  const navigate = useNavigate();
  const colorOf = useTags((s) => s.colorOf);
  const completeCheck = useCompleteCheck();
  const [activeTag, setActiveTag] = useState<string | null>(null);
  // Filtro por TIPO: todos / solo rutinas / solo hábitos.
  const [typeFilter, setTypeFilter] = useState<'all' | 'rutinas' | 'habitos' | 'eventos'>('all');
  const [eventSheetOpen, setEventSheetOpen] = useState(false);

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

  // Tags de toda la app (rutinas + notas), para el filtro del calendario. Las
  // notas se etiquetan con #hashtags en el cuerpo (el campo `tag` legado ya no
  // se usa: migrado y sin escritores).
  const tagsOfNote = (n: Note): string[] => extractTags(n.body);
  const allTags = useMemo(() => {
    const s = new Set<string>();
    active.forEach((it) => (it.tags ?? []).forEach((t) => s.add(t)));
    notes.forEach((n) => tagsOfNote(n).forEach((t) => s.add(t)));
    return [...s].sort();
  }, [active, notes]);

  // Eventos del día, filtrados por TIPO (rutinas/hábitos) y por tag si hay uno.
  const dayEvents = useMemo(() => {
    let list = selectedEvents;
    // Rutinas = ni hábito ni evento (de fecha fija); eventos = los que tienen date.
    if (typeFilter === 'rutinas') list = list.filter((it) => !it.isHabit && !it.date);
    else if (typeFilter === 'habitos') list = list.filter((it) => it.isHabit);
    else if (typeFilter === 'eventos') list = list.filter((it) => !!it.date);
    if (activeTag) list = list.filter((it) => (it.tags ?? []).includes(activeTag));
    return list;
  }, [selectedEvents, activeTag, typeFilter]);
  // Notas que coinciden con el tag activo (filtrables desde el calendario).
  const taggedNotes = useMemo(
    () => (activeTag ? notes.filter((n) => tagsOfNote(n).includes(activeTag)) : []),
    [notes, activeTag],
  );

  const monthLabel = viewMonth.toLocaleDateString(intlLocale(), {
    month: 'long',
    year: 'numeric',
  });
  const selectedLabel = selectedDate.toLocaleDateString(intlLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const shiftMonth = (delta: number) =>
    setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));

  const wide = useWideCalendar();

  // Agenda de escritorio: progreso del día + agrupación por franja.
  const dayDone = dayEvents.filter(
    (e) => completionCountOf(e.id, selected, completions) >= timesPerDayOf(e),
  ).length;
  const dayTotal = dayEvents.length;
  const dayPct = dayTotal ? Math.round((dayDone / dayTotal) * 100) : 0;
  const dayTitle = `${cap(selectedDate.toLocaleDateString(intlLocale(), { weekday: 'long' }))} ${selectedDate.getDate()}`;
  const groups = groupByDaypart(dayEvents);

  // Calendario del mes — se reutiliza IGUAL en móvil y escritorio.
  const calendarEl = (
    <>
      <div className="cal-monthbar">
        <button className="cal-nav-btn" onClick={() => shiftMonth(-1)} aria-label={t('tabs.calendario.mesAnterior')}>
          <Back />
        </button>
        <div className="cal-monthtitle">{monthLabel}</div>
        <button className="cal-nav-btn" onClick={() => shiftMonth(1)} aria-label={t('tabs.calendario.mesSiguiente')}>
          <Back style={{ transform: 'rotate(180deg)' }} />
        </button>
      </div>

      <div className="cal-weekbar">
        {WEEKDAY_ORDER.map((d, i) => (
          <span key={`h-${d}-${i}`}>{weekdayShort(d)}</span>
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
                    aria-label={`${date.getDate()}${hasEvents ? `, ${t('tabs.calendario.conEventos')}` : ''}${isRiver ? `, ${t('tabs.calendario.conRacha')}` : ''}`}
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

  // Filtro por TIPO (rutinas / hábitos): segmento de pills. Va en móvil y
  // escritorio, además del filtro por tags.
  const typeFilterEl = (
    <div className="cal-typefilter">
      {(
        [
          ['all', 'tabs.calendario.filtros.all'],
          ['rutinas', 'tabs.calendario.filtros.rutinas'],
          ['habitos', 'tabs.calendario.filtros.habitos'],
          ['eventos', 'tabs.calendario.filtros.eventos'],
        ] as const
      ).map(([k, labelKey]) => (
        <button
          key={k}
          className={`pill ${typeFilter === k ? 'active' : ''}`}
          onClick={() => setTypeFilter(k)}
        >
          {t(labelKey)}
        </button>
      ))}
    </div>
  );

  // Filtro (escritorio): tags como PUNTO de color + nombre, clicables.
  const filterDesktop = allTags.length > 0 && (
    <div className="cal-filter">
      <h3 className="cal-filter__head">{t('tabs.rutinas.filtros.filtrar')}</h3>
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
          {t('general.hechos', { done: dayDone, total: dayTotal })}
        </div>
        <div className="cal-agenda__bar">
          <span style={{ width: `${dayPct}%` }} />
        </div>
      </div>

      {dayTotal === 0 ? (
        <EmptyMini>
          {activeTag ? t('tabs.calendario.sinNadaConTag', { tag: activeTag }) : t('tabs.calendario.sinNada')}
        </EmptyMini>
      ) : (
        groups.map((g) => (
          <section className="cal-fr" key={g.key}>
            <h3 className="cal-fr__head">{t(g.labelKey)}</h3>
            {g.items.map((it) => {
              const tgt = timesPerDayOf(it);
              const cnt = completionCountOf(it.id, selected, completions);
              const done = cnt >= tgt;
              const tagColors = (it.tags ?? []).map((t) => colorOf(t).value);
              const bg = tagBackgroundStyle(tagColors);
              return (
                <SwipeRow
                  key={it.id}
                  disabled={lockedDay}
                  onSwipeRight={() => completeCheck(it, selected)}
                  onSwipeLeft={() => {
                    playRemove();
                    archiveItem(it.id);
                  }}
                >
                  <div className={`cal-ev ${tagColors.length ? 'tagged' : ''}`} style={bg}>
                  <div className="cal-ev__time">{it.startTime ? fmtTime(it.startTime) : '—'}</div>
                  <CountCheck
                    count={cnt}
                    target={tgt}
                    disabled={lockedDay}
                    onOpen={() => completeCheck(it, selected)}
                  />
                  <div className="cal-ev__body">
                    <div className={`cal-ev__name ${done ? 'done' : ''}`}>
                      {stripTags(it.text) || it.text}
                    </div>
                    <div className="cal-ev__meta">
                      {it.date && (
                        <span className="cal-ev__event">
                          <Calendar style={{ width: 12, height: 12, verticalAlign: '-2px' }} /> {t('routines.item.evento')}
                        </span>
                      )}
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
                          title={t('tabs.calendario.seRepite', { dias: recurrenceLabel(it.days!) })}
                          aria-label={t('tabs.calendario.seRepite', { dias: recurrenceLabel(it.days!) })}
                        >
                          <Repeat />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                </SwipeRow>
              );
            })}
          </section>
        ))
      )}

      {activeTag && taggedNotes.length > 0 && (
        <section className="cal-fr">
          <h3 className="cal-fr__head">{t('tabs.calendario.notasConTag', { tag: activeTag })}</h3>
          {taggedNotes.map((n) => (
            <button key={n.id} className="cal-ev cal-ev--note" onClick={() => navigate(`/notas/${n.id}`)}>
              <div className="cal-ev__time">—</div>
              <div className="cal-ev__body">
                <div className="cal-ev__name">
                  {n.body.split('\n')[0].replace(/^#+\s*/, '').slice(0, 60) || t('tabs.calendario.notaSinTitulo')}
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
            {typeFilterEl}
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

          {typeFilterEl}

          {allTags.length > 0 && (
            <div className="tagrow">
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
              {activeTag ? t('tabs.calendario.sinNadaConTag', { tag: activeTag }) : t('tabs.calendario.sinNada')}
            </EmptyMini>
          ) : (
            groupByDaypart(dayEvents).map((g) => (
            <section className="daypart" key={g.key}>
              <h3 className="daypart-head">{t(g.labelKey)}</h3>
              <div className="cal-events">
              {g.items.map((it) => {
                const tgt = timesPerDayOf(it);
                const cnt = completionCountOf(it.id, selected, completions);
                const done = cnt >= tgt;
                const bg = tagBackgroundStyle((it.tags ?? []).map((t) => colorOf(t).value));
                return (
                  <SwipeRow
                    key={it.id}
                    disabled={lockedDay}
                    onSwipeRight={() => completeCheck(it, selected)}
                    onSwipeLeft={() => {
                      playRemove();
                      archiveItem(it.id);
                    }}
                  >
                  <div className={`card ${bg ? 'is-tagged' : ''}`} style={bg}>
                    <CountCheck
                      count={cnt}
                      target={tgt}
                      disabled={lockedDay}
                      onOpen={() => completeCheck(it, selected)}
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
                            <Flame style={{ width: 13, height: 13 }} /> {t('routines.item.habito')}
                          </span>
                        )}
                        {it.date && (
                          <span className="event-dot">
                            <Calendar style={{ width: 13, height: 13 }} /> {t('routines.item.evento')}
                          </span>
                        )}
                        {(it.tags ?? []).map((tag) => (
                          <TagChip key={tag} tag={tag} />
                        ))}
                      </div>
                      {hasDays(it) && (
                        <div className="cal-recur">{t('tabs.calendario.seRepite', { dias: recurrenceLabel(it.days!) })}</div>
                      )}
                    </div>
                  </div>
                  </SwipeRow>
                );
              })}
              </div>
            </section>
            ))
          )}

          {activeTag && taggedNotes.length > 0 && (
            <>
              <div className="cal-day-head">{t('tabs.calendario.notasConTag', { tag: activeTag })}</div>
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
                        {n.body.split('\n')[0].replace(/^#+\s*/, '').slice(0, 60) || t('tabs.calendario.notaSinTitulo')}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {/* Crear EVENTO de fecha fija. Vive solo acá (no en Rutinas/Hábitos):
          precarga el día seleccionado del calendario. */}
      <button
        className="fab"
        onClick={() => setEventSheetOpen(true)}
        aria-label={t('tabs.calendario.crearEvento')}
      >
        <Plus />
      </button>

      <EventSheet
        open={eventSheetOpen}
        onClose={() => setEventSheetOpen(false)}
        onCreate={addItem}
        nextOrder={active.length}
        defaultDate={selected}
      />
    </div>
  );
}
