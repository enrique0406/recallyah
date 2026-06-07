import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { HabitTarget, HabitTargetType, Item, Weekday } from '@/domain/types';
import { liveLabel } from '@/domain/lens';
import { TAG_PALETTE, resolveTagColor } from '@/domain/tags';
import { useTagColors } from '@/data/tagColors';
import { Clock, Calendar, TagIco, Flame, X } from '@/shared/ui/icons';
import DayPicker from '@/shared/ui/DayPicker';
import TimePicker from '@/shared/ui/TimePicker';
import TagChip from '@/shared/ui/TagChip';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreate: (input: Omit<Item, 'id' | 'createdAt'>) => void;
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
  const [days, setDays] = useState<Weekday[]>([]);
  const [tag, setTag] = useState('');
  const [tagColorValue, setTagColorValue] = useState(''); // '' = color por defecto del tag
  const [isHabit, setIsHabit] = useState(false);
  const tagColors = useTagColors((s) => s.colors);
  const setTagColor = useTagColors((s) => s.setColor);
  const [targetType, setTargetType] = useState<HabitTargetType>('daily');
  const [perWeek, setPerWeek] = useState(3);
  const [targetDays, setTargetDays] = useState<Weekday[]>([]);

  // Resetear al abrir.
  useEffect(() => {
    if (open) {
      setText('');
      setTimeMode('none');
      setExactTime('07:00');
      setExactEnd('');
      setDays([]);
      setTag('');
      setTagColorValue('');
      setIsHabit(false);
      setTargetType('daily');
      setPerWeek(3);
      setTargetDays([]);
    }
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

  const tagName = tag.trim().replace(/^#/, '');
  // Color seleccionado: el override del usuario, si no el color actual del tag.
  const selectedTagColor =
    tagColorValue || (tagName ? resolveTagColor(tagColors, tagName).value : TAG_PALETTE[0].value);

  const buildTarget = (): HabitTarget | undefined => {
    if (!isHabit) return undefined;
    if (targetType === 'days_per_week') return { type: 'days_per_week', count: perWeek };
    if (targetType === 'specific_days') return { type: 'specific_days', days: targetDays };
    return { type: 'daily' };
  };

  const save = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    // Guardar el color del tag globalmente (mismo color en toda la app).
    if (tagName) setTagColor(tagName, selectedTagColor);
    onCreate({
      text: trimmed,
      startTime: time,
      endTime,
      days: hasDays ? days : undefined,
      tag: tagName || undefined,
      isHabit,
      target: buildTarget(),
      order: nextOrder,
      archived: false,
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
            className="sheet"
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
                <TagIco size={14} /> Etiqueta
              </span>
              <input
                className="tag-input"
                placeholder="salud, foco, casa…"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
              />
              {tagName && (
                <div className="tag-color">
                  <div
                    className="tag-color__swatches"
                    role="radiogroup"
                    aria-label="Color del tag"
                  >
                    {TAG_PALETTE.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        role="radio"
                        aria-checked={selectedTagColor === c.value}
                        aria-label={`Color ${c.value}`}
                        className={`tag-color__dot ${selectedTagColor === c.value ? 'on' : ''}`}
                        style={{ background: c.value }}
                        onClick={() => setTagColorValue(c.value)}
                      />
                    ))}
                  </div>
                  <TagChip tag={tagName} color={selectedTagColor} />
                </div>
              )}
            </div>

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
