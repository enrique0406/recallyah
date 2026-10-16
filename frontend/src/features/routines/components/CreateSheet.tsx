import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import type { HabitTarget, Item, Weekday } from '@/domain/types';
import { liveLabel } from '@/domain/lens';
import { addDays, dayKeyToDate, toDayKey, todayKey } from '@/domain/dates';
import { formatToday } from '@/shared/utils/dateFormatters';
import { deriveReminderMode, REMINDER_OFFSETS, resolveReminderTime, type ReminderMode } from '@/domain/reminder';
import { Back, Bell, Calendar, ChevronDown, Clock, Flame, Minus, Plus, X } from '@/shared/ui/icons';
import DayPicker from '@/shared/ui/DayPicker';
import TagPicker from '@/features/routines/components/TagPicker';
import { useStore } from '@/data/store';

// Formulario de Rutinas, igual al CreateSheet de la app: crea o EDITA (si llega
// `item`) una rutina, un hábito o un evento. Extra de la web (spec, Parte 2.2):
// al crear una rutina se cargan sus 3 mini hábitos.
interface Props {
  open: boolean;
  onClose: () => void;
  // Devuelve el Item creado, o null si el alta se bloqueó (cupo del plan gratis).
  onCreate: (input: Omit<Item, 'id' | 'createdAt'>) => Item | null;
  nextOrder: number;
  item?: Item | null;
}

type TimeMode = 'none' | 'morning' | 'afternoon' | 'exact';
type Kind = 'routine' | 'habit' | 'event';

const pad = (n: number) => String(n).padStart(2, '0');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const hm = (s: string) => [parseInt(s.slice(0, 2), 10) || 0, parseInt(s.slice(3, 5), 10) || 0];
const DURATION_MINS = [10, 15, 20, 30, 45, 60] as const;
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function addMinutes(hhmm: string, mins: number): string | undefined {
  const [h, m] = hm(hhmm);
  const total = h * 60 + m + mins;
  return total >= 24 * 60 ? undefined : `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}
function durationBetween(start?: string, end?: string): number {
  if (!start || !end) return 0;
  const [sh, sm] = hm(start);
  const [eh, em] = hm(end);
  return Math.max(0, eh * 60 + em - (sh * 60 + sm));
}

export default function CreateSheet({ open, onClose, onCreate, nextOrder, item }: Props) {
  const { t } = useTranslation();
  const updateItem = useStore((s) => s.updateItem);
  const setItemTags = useStore((s) => s.setItemTags);
  const addStep = useStore((s) => s.addStep);
  const editing = !!item;

  const [text, setText] = useState('');
  const [kind, setKind] = useState<Kind>('routine');
  const [eventDate, setEventDate] = useState(todayKey());
  const [timeMode, setTimeMode] = useState<TimeMode>('none');
  const [hour, setHour] = useState(7);
  const [minute, setMinute] = useState(0);
  const [days, setDays] = useState<Weekday[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [perDay, setPerDay] = useState(1);
  const [weekCount, setWeekCount] = useState<number | undefined>(undefined);
  const [durationMin, setDurationMin] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [endEnabled, setEndEnabled] = useState(false);
  const [endHour, setEndHour] = useState(8);
  const [endMinute, setEndMinute] = useState(0);
  const [reminderMode, setReminderMode] = useState<ReminderMode>('none');
  const [remHour, setRemHour] = useState(7);
  const [remMinute, setRemMinute] = useState(0);
  const [steps, setSteps] = useState(['', '', '']);

  // Al abrir: pre-llena desde el item (edición) o resetea (creación).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    const it = item ?? null;
    setText(it?.text ?? '');
    if (it?.startTime) {
      const [h, m] = hm(it.startTime);
      setTimeMode('exact');
      setHour(h);
      setMinute(m);
    } else {
      setTimeMode('none');
      setHour(7);
      setMinute(0);
    }
    setDays(it?.days ?? []);
    setSelectedTags(it?.tags ?? []);
    setKind(it ? (it.date ? 'event' : it.isHabit ? 'habit' : 'routine') : 'routine');
    setEventDate(it?.date ?? todayKey());
    const tg = it?.target;
    setPerDay(tg?.type === 'daily' ? (tg.count ?? 1) : 1);
    setWeekCount(tg?.type === 'days_per_week' ? tg.count : undefined);
    setDurationMin(
      it ? (it.date ? durationBetween(it.startTime, it.endTime) || it.repDurationMin || 0 : (it.repDurationMin ?? 0)) : 0,
    );
    setMoreOpen(false);
    if (it?.endTime) {
      const [h, m] = hm(it.endTime);
      setEndEnabled(true);
      setEndHour(h);
      setEndMinute(m);
    } else {
      setEndEnabled(false);
      setEndHour(8);
      setEndMinute(0);
    }
    const r = deriveReminderMode(it?.reminderTime, it?.startTime);
    const [rh, rm] = hm(r.exact || '07:00');
    setReminderMode(it ? r.mode : 'none');
    setRemHour(rh);
    setRemMinute(rm);
    setSteps(['', '', '']);
  }, [open, item]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Mientras el sheet está abierto se oculta la barra inferior (en iOS tapa "Guardar").
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('sheet-open');
    return () => document.body.classList.remove('sheet-open');
  }, [open]);

  const time =
    timeMode === 'morning' ? '08:00' : timeMode === 'afternoon' ? '16:00' : timeMode === 'exact' ? `${pad(hour)}:${pad(minute)}` : undefined;
  const hasTime = !!time;
  const hasDays = days.length > 0;
  const endTime = timeMode === 'exact' && endEnabled ? `${pad(endHour)}:${pad(endMinute)}` : undefined;
  const validEnd = endTime && time && endTime > time ? endTime : undefined;
  const reminderTime = resolveReminderTime(reminderMode, `${pad(remHour)}:${pad(remMinute)}`, time);
  const isHabit = kind === 'habit';
  const isEvent = kind === 'event';
  const eventEnd = isEvent && time && durationMin > 0 ? addMinutes(time, durationMin) : undefined;
  const resolvedEnd = isEvent ? eventEnd : validEnd;
  const endInvalid = !isEvent && endEnabled && timeMode === 'exact' && !validEnd;

  const buildTarget = (): HabitTarget | undefined => {
    if (!isHabit) return undefined;
    if (weekCount != null && weekCount >= 1 && weekCount < 7) return { type: 'days_per_week', count: weekCount };
    return { type: 'daily', count: perDay };
  };

  const save = () => {
    const trimmed = text.trim();
    if (!trimmed || endInvalid) return;
    // null (no undefined) para que la API borre el campo al editar, como la app.
    const payload = {
      text: trimmed,
      startTime: time ?? null,
      endTime: resolvedEnd ?? null,
      reminderTime: reminderTime ?? null,
      days: kind === 'routine' && hasDays ? days : [],
      isHabit,
      target: buildTarget() ?? null,
      date: isEvent ? eventDate : null,
      repDurationMin: !isEvent && durationMin > 0 ? durationMin : null,
    } as unknown as Partial<Item>;
    if (item) {
      updateItem(item.id, payload);
      const prev = item.tags ?? [];
      if (selectedTags.length !== prev.length || selectedTags.some((tg) => !prev.includes(tg))) {
        setItemTags(item.id, selectedTags);
      }
    } else {
      const created = onCreate({
        ...(payload as Omit<Item, 'id' | 'createdAt'>),
        date: isEvent ? eventDate : undefined,
        order: nextOrder,
        archived: false,
        tags: selectedTags.length ? selectedTags : undefined,
      });
      if (!created) return;
      if (kind === 'routine') steps.forEach((s) => s.trim() && addStep(created.id, { text: s }));
    }
    onClose();
  };

  const title = editing
    ? isEvent
      ? 'routines.crear.tituloEditarEvento'
      : isHabit
        ? 'routines.crear.tituloEditarHabito'
        : 'routines.crear.tituloEditar'
    : isEvent
      ? 'routines.crear.tituloNuevoEvento'
      : isHabit
        ? 'routines.crear.tituloNuevoHabito'
        : 'routines.crear.tituloNuevaRutina';

  const stepper = (value: number, set: (n: number) => void, min: number, max: number) => (
    <div className="perday-stepper">
      <button type="button" className="perday-btn" onClick={() => set(Math.max(min, value - 1))} disabled={value <= min} aria-label={t('rutina.editor.menos')}>
        <Minus size={16} />
      </button>
      <span className="perday-value">{value}</span>
      <button type="button" className="perday-btn" onClick={() => set(Math.min(max, value + 1))} disabled={value >= max} aria-label={t('rutina.editor.mas')}>
        <Plus size={16} />
      </button>
    </div>
  );

  const wheels = (h: number, setH: (n: number) => void, m: number, setM: (n: number) => void, labelH: string, labelM: string) => (
    <div className="time-wheels">
      <NumberStrip values={HOURS} value={h} onChange={setH} label={labelH} />
      <span className="time-wheels__colon">:</span>
      <NumberStrip values={MINUTES} value={m} onChange={setM} label={labelM} />
    </div>
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="sheet-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className="sheet sheet--form"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grip" />
            <div className="sheet-head">
              <span className="sheet-title">{t(title)}</span>
              <button className="sheet-x" onClick={onClose} aria-label={t('common.cerrar')}>
                <X size={18} />
              </button>
            </div>

            <div className="sheet-scroll">
              <div className="kind-row">
                {(['routine', 'habit', 'event'] as const).map((k) => (
                  <button key={k} type="button" className={`kind-box ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>
                    {k === 'habit' ? <Flame size={14} /> : k === 'event' ? <Calendar size={14} /> : null}
                    {t(k === 'routine' ? 'routines.crear.tipoRutina' : k === 'habit' ? 'routines.crear.tipoHabito' : 'routines.crear.tipoEvento')}
                  </button>
                ))}
              </div>
              <div className="kind-hint">{t(`routines.crear.desc.${kind}`)}</div>

              <input
                className="big-input"
                placeholder={t(isEvent ? 'routines.crear.placeholderEvento' : 'routines.crear.placeholderTexto')}
                value={text}
                autoFocus
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && save()}
              />

              {isEvent && (
                <div className="field">
                  <span className="field-label">
                    <Calendar size={14} /> {t('routines.crear.fecha')}
                  </span>
                  <div className="date-row">
                    <button type="button" className="date-row__nav" onClick={() => setEventDate(toDayKey(addDays(dayKeyToDate(eventDate), -1)))} aria-label={t('tabs.calendario.mesAnterior')}>
                      <Back />
                    </button>
                    <span className="date-row__label">{cap(formatToday(dayKeyToDate(eventDate)))}</span>
                    <button type="button" className="date-row__nav" onClick={() => setEventDate(toDayKey(addDays(dayKeyToDate(eventDate), 1)))} aria-label={t('tabs.calendario.mesSiguiente')}>
                      <Back style={{ transform: 'rotate(180deg)' }} />
                    </button>
                    {eventDate !== todayKey() && (
                      <button type="button" className="chip" onClick={() => setEventDate(todayKey())}>
                        {t('common.hoy')}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {isHabit && (
                <div className="field">
                  <div className="perday-row">
                    {weekCount != null ? (
                      <>
                        <span className="perday-label">{t('habits.detalle.objetivoTipo.days_per_week')}</span>
                        {stepper(weekCount, setWeekCount, 1, 6)}
                      </>
                    ) : (
                      <>
                        <span className="perday-label">{t('habits.detalle.vecesPorDia')}</span>
                        {stepper(perDay, setPerDay, 1, 10)}
                      </>
                    )}
                  </div>
                </div>
              )}

              <div className="field">
                <span className="field-label">
                  <Clock size={14} /> {t('routines.crear.hora')}
                </span>
                <div className="chip-row">
                  {(['none', 'morning', 'afternoon', 'exact'] as const).map((m) => (
                    <button key={m} type="button" className={`chip ${timeMode === m ? 'on' : ''}`} onClick={() => setTimeMode(m)}>
                      {t(`routines.crear.horaModo.${m === 'none' ? 'sinHora' : m === 'morning' ? 'manana' : m === 'afternoon' ? 'tarde' : 'exacta'}`)}
                    </button>
                  ))}
                </div>
                {timeMode === 'exact' && wheels(hour, setHour, minute, setMinute, t('routines.crear.hora'), t('routines.crear.min'))}
              </div>

              <div className="field">
                <span className="field-label">{t('routines.crear.duracion')}</span>
                <div className="chip-row">
                  <button type="button" className={`chip ${durationMin === 0 ? 'on' : ''}`} onClick={() => setDurationMin(0)}>
                    {t(isEvent ? 'routines.crear.sinDuracionEvento' : 'routines.crear.sinDuracion')}
                  </button>
                  {DURATION_MINS.map((n) => (
                    <button key={n} type="button" className={`chip ${durationMin === n ? 'on' : ''}`} onClick={() => setDurationMin(n)}>
                      {t('routines.crear.minutos', { count: n })}
                    </button>
                  ))}
                </div>
              </div>

              {kind === 'routine' && (
                <div className="field">
                  <span className="field-label">
                    <Calendar size={14} /> {t('routines.crear.dias')}
                  </span>
                  <DayPicker value={days} onChange={setDays} />
                </div>
              )}

              {kind === 'routine' && !editing && (
                <div className="field">
                  <span className="field-label">{t('rutina.crear.miniHabitos')}</span>
                  <div className="rsteps__new">
                    {steps.map((s, i) => (
                      <input
                        key={i}
                        className="rsteps__new-input"
                        value={s}
                        maxLength={200}
                        placeholder={t('rutina.crear.miniHabitoN', { n: i + 1 })}
                        onChange={(e) => setSteps((cur) => cur.map((v, j) => (j === i ? e.target.value : v)))}
                      />
                    ))}
                  </div>
                </div>
              )}

              {!isEvent && (
                <button type="button" className="more-btn" onClick={() => setMoreOpen((v) => !v)}>
                  {t('routines.crear.masOpciones')}
                  <ChevronDown size={18} style={{ transform: moreOpen ? 'rotate(180deg)' : undefined }} />
                </button>
              )}

              {(isEvent || moreOpen) && (
                <>
                  {!isEvent && timeMode === 'exact' && (
                    <div className="field">
                      <div className="field toggle-row">
                        <span className="lbl">{t('routines.crear.horaDeFin')}</span>
                        <button type="button" className={`switch ${endEnabled ? 'on' : ''}`} onClick={() => setEndEnabled((v) => !v)} aria-pressed={endEnabled}>
                          <span className="knob" />
                        </button>
                      </div>
                      {endEnabled && wheels(endHour, setEndHour, endMinute, setEndMinute, t('routines.crear.horaFin'), t('routines.crear.minFin'))}
                      {endInvalid && <div className="tpk-warn">{t('routines.crear.avisoHoraFin')}</div>}
                    </div>
                  )}

                  <div className="field">
                    <span className="field-label">
                      <Bell size={14} /> {t('routines.crear.recordatorio')}
                    </span>
                    <div className="chip-row">
                      <button type="button" className={`chip ${reminderMode === 'none' ? 'on' : ''}`} onClick={() => setReminderMode('none')}>
                        {t('routines.crear.sinAviso')}
                      </button>
                      {REMINDER_OFFSETS.map((o) => (
                        <button key={o.key} type="button" className={`chip ${reminderMode === o.key ? 'on' : ''}`} onClick={() => setReminderMode(o.key)} disabled={!hasTime}>
                          {t(o.labelKey)}
                        </button>
                      ))}
                      <button type="button" className={`chip ${reminderMode === 'exact' ? 'on' : ''}`} onClick={() => setReminderMode('exact')}>
                        {t('routines.crear.horaExacta')}
                      </button>
                    </div>
                    {reminderMode === 'exact' && wheels(remHour, setRemHour, remMinute, setRemMinute, t('routines.crear.horaAviso'), t('routines.crear.minAviso'))}
                    {!hasTime && reminderMode !== 'none' && reminderMode !== 'exact' && (
                      <div className="tpk-warn">{t('routines.crear.avisoNecesitaHora')}</div>
                    )}
                  </div>

                  <TagPicker selected={selectedTags} onChange={setSelectedTags} />
                </>
              )}
            </div>

            <div className="sheet-footer">
              <div className="live-label">
                {isEvent
                  ? t('routines.crear.liveEvento', { fecha: cap(formatToday(dayKeyToDate(eventDate))) })
                  : liveLabel(hasTime, kind === 'routine' && hasDays, isHabit)}
              </div>
              <button className="btn-primary" disabled={!text.trim() || endInvalid} onClick={save}>
                {t(editing ? 'common.guardarCambios' : 'common.guardar')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Tira horizontal de números (hora / minuto), igual que la app.
function NumberStrip({ values, value, onChange, label }: { values: number[]; value: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="numstrip" role="listbox" aria-label={label}>
      {values.map((n) => (
        <button key={n} type="button" role="option" aria-selected={n === value} className={`numstrip__n ${n === value ? 'on' : ''}`} onClick={() => onChange(n)}>
          {pad(n)}
        </button>
      ))}
    </div>
  );
}
