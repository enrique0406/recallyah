import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { intlLocale } from '@/i18n/appI18n';
import type { Item } from '@/domain/types';
import { Clock, Calendar, X, Bell } from '@/shared/ui/icons';
import { dayKeyToDate } from '@/domain/dates';
import DatePicker from '@/shared/ui/DatePicker';
import TimePicker from '@/shared/ui/TimePicker';
import ReminderField from '@/shared/ui/ReminderField';
import { resolveReminderTime, type ReminderMode } from '@/domain/reminder';
import TagPicker from '@/features/routines/components/TagPicker';

interface Props {
  open: boolean;
  onClose: () => void;
  // Devuelve el Item creado, o null si el alta se bloqueó (cupo del plan gratis).
  onCreate: (input: Omit<Item, 'id' | 'createdAt'>) => Item | null;
  nextOrder: number;
  // Día seleccionado en el calendario (DayKey "YYYY-MM-DD"): precarga la fecha.
  defaultDate: string;
}

type TimeMode = 'none' | 'morning' | 'afternoon' | 'exact';

// Crea un EVENTO de fecha fija (solo vive en el calendario; no es rutina ni
// hábito). A diferencia de CreateSheet: lleva FECHA (no días de la semana), no
// hay toggle de hábito ni plantillas. Comparte hora/recordatorio/etiquetas.
export default function EventSheet({ open, onClose, onCreate, nextOrder, defaultDate }: Props) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [timeMode, setTimeMode] = useState<TimeMode>('none');
  const [exactTime, setExactTime] = useState('09:00');
  const [exactEnd, setExactEnd] = useState('');
  const [reminderMode, setReminderMode] = useState<ReminderMode>('none');
  const [reminderExact, setReminderExact] = useState('09:00');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  // Resetear los campos al abrir (mismo patrón de form-reset que CreateSheet).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (open) {
      setText('');
      setDate(defaultDate);
      setTimeMode('none');
      setExactTime('09:00');
      setExactEnd('');
      setReminderMode('none');
      setReminderExact('09:00');
      setSelectedTags([]);
    }
  }, [open, defaultDate]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Ocultar la barra inferior flotante mientras el sheet está abierto (ver nota
  // en CreateSheet: en iOS su backdrop-filter tapa "Guardar").
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('sheet-open');
    return () => document.body.classList.remove('sheet-open');
  }, [open]);

  const resolvedTime = (): string | undefined => {
    switch (timeMode) {
      case 'morning':
        return '08:00';
      case 'afternoon':
        return '16:00';
      case 'exact':
        return exactTime;
      default:
        return undefined;
    }
  };

  const time = resolvedTime();
  const hasTime = !!time;
  const endTime =
    timeMode === 'exact' && exactEnd && exactEnd > exactTime ? exactEnd : undefined;

  // Etiqueta legible del día elegido para el footer ("Evento del jue 25 jun").
  const dateLabel = date
    ? dayKeyToDate(date).toLocaleDateString(intlLocale(), {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      })
    : '';

  const save = () => {
    const trimmed = text.trim();
    if (!trimmed || !date) return;
    onCreate({
      text: trimmed,
      date, // ← marca esto como EVENTO de fecha fija
      startTime: time,
      endTime,
      reminderTime: resolveReminderTime(reminderMode, reminderExact, time),
      isHabit: false,
      order: nextOrder,
      archived: false,
      tags: selectedTags.length ? selectedTags : undefined,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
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
              <span className="sheet-title">{t('routines.crear.tituloNuevoEvento')}</span>
              <button className="sheet-x" onClick={onClose} aria-label={t('common.cerrar')}>
                <X size={18} />
              </button>
            </div>

            <div className="sheet-scroll">
              <input
                className="big-input"
                placeholder={t('routines.crear.placeholderEvento')}
                value={text}
                autoFocus
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') save();
                }}
              />

              <div className="field">
                <span className="field-label">
                  <Calendar size={14} /> {t('routines.crear.fecha')}
                </span>
                <DatePicker value={date} onChange={setDate} />
              </div>

              <div className="field">
                <span className="field-label">
                  <Clock size={14} /> {t('routines.crear.hora')}
                </span>
                <div className="chip-row">
                  {(
                    [
                      ['none', 'routines.crear.horaModo.sinHora'],
                      ['morning', 'routines.crear.horaModo.manana'],
                      ['afternoon', 'routines.crear.horaModo.tarde'],
                      ['exact', 'routines.crear.horaModo.exacta'],
                    ] as [TimeMode, string][]
                  ).map(([mode, labelKey]) => (
                    <button
                      key={mode}
                      className={`chip ${timeMode === mode ? 'on' : ''}`}
                      onClick={() => setTimeMode(mode)}
                    >
                      {t(labelKey)}
                    </button>
                  ))}
                </div>
                {timeMode === 'exact' && (
                  <div className="time-range">
                    <TimePicker
                      value={exactTime}
                      onChange={setExactTime}
                      label={t('rutina.crear.horaInicio')}
                      placeholder={t('rutina.crear.empieza')}
                    />
                    <span className="time-range__sep">–</span>
                    <TimePicker
                      value={exactEnd}
                      onChange={setExactEnd}
                      label={t('routines.crear.horaDeFin')}
                      placeholder={t('rutina.crear.termina')}
                      min={exactTime}
                    />
                    <span className="time-range__hint">{t('rutina.crear.finOpcional')}</span>
                  </div>
                )}
              </div>

              <div className="field">
                <span className="field-label">
                  <Bell size={14} /> {t('routines.crear.recordatorio')}{' '}
                  <em className="field-soon">· {t('rutina.crear.prontoEnApp')}</em>
                </span>
                <ReminderField
                  mode={reminderMode}
                  exact={reminderExact}
                  hasStart={hasTime}
                  onModeChange={setReminderMode}
                  onExactChange={setReminderExact}
                />
              </div>

              <TagPicker selected={selectedTags} onChange={setSelectedTags} />
            </div>

            <div className="sheet-footer">
              <div className="live-label">
                {dateLabel ? t('routines.crear.liveEvento', { fecha: dateLabel }) : t('general.elegirFecha')}
              </div>
              <button className="btn-primary" disabled={!text.trim() || !date} onClick={save}>
                {t('common.guardar')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
