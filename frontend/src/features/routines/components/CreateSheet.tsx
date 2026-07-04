import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { HabitTarget, HabitTargetType, Item, Weekday } from '@/domain/types';
import { liveLabel } from '@/domain/lens';
import { Clock, Calendar, Flame, X, Bell, Plus, Minus } from '@/shared/ui/icons';
import DayPicker from '@/shared/ui/DayPicker';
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
}

type TimeMode = 'none' | 'morning' | 'afternoon' | 'exact';

const TARGET_LABELS: Record<HabitTargetType, string> = {
  daily: 'Todos los días',
  days_per_week: 'Días por semana',
  specific_days: 'Días específicos',
};

export default function CreateSheet({ open, onClose, onCreate, nextOrder }: Props) {
  const [text, setText] = useState('');
  const [timeMode, setTimeMode] = useState<TimeMode>('none');
  const [exactTime, setExactTime] = useState('07:00');
  const [exactEnd, setExactEnd] = useState(''); // hora fin (opcional)
  const [reminderMode, setReminderMode] = useState<ReminderMode>('none');
  const [reminderExact, setReminderExact] = useState('07:00');
  const [days, setDays] = useState<Weekday[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]); // nombres adjuntos
  const [isHabit, setIsHabit] = useState(false);
  const [targetType, setTargetType] = useState<HabitTargetType>('daily');
  const [perWeek, setPerWeek] = useState(3);
  const [perDay, setPerDay] = useState(1); // veces por día (target diario)
  const [targetDays, setTargetDays] = useState<Weekday[]>([]);

  // Resetear los campos al abrir el sheet (patrón intencional de form-reset).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (open) {
      setText('');
      setTimeMode('none');
      setExactTime('07:00');
      setExactEnd('');
      setReminderMode('none');
      setReminderExact('07:00');
      setDays([]);
      setSelectedTags([]);
      setIsHabit(false);
      setTargetType('daily');
      setPerWeek(3);
      setPerDay(1);
      setTargetDays([]);
    }
  }, [open]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Mientras el sheet está abierto ocultamos la barra inferior flotante: en iOS
  // su `backdrop-filter` la pinta por encima del modal y tapa "Guardar".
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
  // Fin solo aplica con hora exacta y si se eligió (debe ser posterior al inicio).
  const endTime =
    timeMode === 'exact' && exactEnd && exactEnd > exactTime ? exactEnd : undefined;
  const hasDays = days.length > 0;

  const buildTarget = (): HabitTarget | undefined => {
    if (!isHabit) return undefined;
    if (targetType === 'days_per_week') return { type: 'days_per_week', count: perWeek };
    if (targetType === 'specific_days') return { type: 'specific_days', days: targetDays };
    return { type: 'daily', count: perDay }; // count = veces por día
  };

  // Stepper de veces por día (1–10).
  const stepPerDay = (delta: number) => {
    setPerDay((n) => Math.min(10, Math.max(1, n + delta)));
  };

  const save = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    // Las etiquetas van en el payload: addItem crea el item y encadena la
    // relación item_tags cuando el item ya existe en el server (sin carrera).
    onCreate({
      text: trimmed,
      startTime: time,
      endTime,
      reminderTime: resolveReminderTime(reminderMode, reminderExact, time),
      days: hasDays ? days : undefined,
      isHabit,
      target: buildTarget(),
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
              <span className="sheet-title">Nueva rutina</span>
              <button className="sheet-x" onClick={onClose} aria-label="Cerrar">
                <X size={18} />
              </button>
            </div>

            {/* Cuerpo scrolleable: el grip + header quedan fijos arriba y el
                footer ("Guardar") fijo abajo; solo este bloque scrollea. */}
            <div className="sheet-scroll">
              <input
                className="big-input"
              placeholder="¿Qué querés hacer?"
              value={text}
              autoFocus
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') save();
              }}
            />

            <div className="field">
              <span className="field-label">
                <Clock size={14} /> Hora
              </span>
              <div className="chip-row">
                {(
                  [
                    ['none', 'Sin hora'],
                    ['morning', 'Mañana'],
                    ['afternoon', 'Tarde'],
                    ['exact', 'Exacta'],
                  ] as [TimeMode, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    className={`chip ${timeMode === mode ? 'on' : ''}`}
                    onClick={() => setTimeMode(mode)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {timeMode === 'exact' && (
                <div className="time-range">
                  <TimePicker
                    value={exactTime}
                    onChange={setExactTime}
                    label="Hora de inicio"
                    placeholder="Empieza"
                  />
                  <span className="time-range__sep">–</span>
                  <TimePicker
                    value={exactEnd}
                    onChange={setExactEnd}
                    label="Hora de fin"
                    placeholder="Termina"
                    min={exactTime}
                  />
                  <span className="time-range__hint">fin opcional</span>
                </div>
              )}
            </div>

            <div className="field">
              <span className="field-label">
                <Calendar size={14} /> Días
              </span>
              <DayPicker value={days} onChange={setDays} />
            </div>

            <div className="field">
              <span className="field-label">
                <Bell size={14} /> Recordatorio <em className="field-soon">· pronto en la app</em>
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

            <div className="field toggle-row">
              <span className="lbl">
                <Flame size={15} /> Seguir como hábito
              </span>
              <button
                className={`switch ${isHabit ? 'on' : ''}`}
                onClick={() => setIsHabit((v) => !v)}
                aria-pressed={isHabit}
              >
                <span className="knob" />
              </button>
            </div>

            {isHabit && (
              <div className="field field--sub">
                <div className="chip-row">
                  {(Object.keys(TARGET_LABELS) as HabitTargetType[]).map((t) => (
                    <button
                      key={t}
                      className={`chip ${targetType === t ? 'on' : ''}`}
                      onClick={() => setTargetType(t)}
                    >
                      {TARGET_LABELS[t]}
                    </button>
                  ))}
                </div>
                {targetType === 'daily' && (
                  <div className="perday-row" style={{ marginTop: 8 }}>
                    <span className="perday-label">Veces por día</span>
                    <div className="perday-stepper">
                      <button
                        type="button"
                        className="perday-btn"
                        onClick={() => stepPerDay(-1)}
                        disabled={perDay <= 1}
                        aria-label="Menos"
                      >
                        <Minus size={16} />
                      </button>
                      <span className="perday-value">{perDay}</span>
                      <button
                        type="button"
                        className="perday-btn"
                        onClick={() => stepPerDay(1)}
                        disabled={perDay >= 10}
                        aria-label="Más"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                )}
                {targetType === 'days_per_week' && (
                  <div className="chip-row" style={{ marginTop: 8 }}>
                    {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                      <button
                        key={n}
                        className={`chip ${perWeek === n ? 'on' : ''}`}
                        onClick={() => setPerWeek(n)}
                      >
                        {n}×
                      </button>
                    ))}
                  </div>
                )}
                {targetType === 'specific_days' && (
                  <div style={{ marginTop: 8 }}>
                    <DayPicker value={targetDays} onChange={setTargetDays} />
                  </div>
                )}
              </div>
            )}

            </div>

            <div className="sheet-footer">
              <div className="live-label">{liveLabel(hasTime, hasDays, isHabit)}</div>
              <button className="btn-primary" disabled={!text.trim()} onClick={save}>
                Guardar
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
