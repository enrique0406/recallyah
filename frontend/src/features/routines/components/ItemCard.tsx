import { memo, useState } from 'react';
import type { Item } from '@/domain/types';
import { LENS_LABEL, lensOf } from '@/domain/lens';
import { WEEKDAY_LABELS, WEEKDAY_ORDER, timeRange, fmtTime } from '@/domain/dates';
import { Bell, Check, Clock, Flame } from '@/shared/ui/icons';
import { stripTags } from '@/domain/tags';
import TagChip from '@/shared/ui/TagChip';
import CheckBox from '@/shared/ui/CheckBox';
import TimePicker from '@/shared/ui/TimePicker';
import ReminderField from '@/shared/ui/ReminderField';
import {
  deriveReminderMode,
  resolveReminderTime,
  type ReminderMode,
} from '@/domain/reminder';

interface Props {
  item: Item;
  done: boolean;
  onToggle: () => void;
  onUpdate: (patch: Partial<Item>) => void;
  showLens?: boolean;
}

// Tarjeta de rutina: check + texto + meta (hora / días / #tags). Estilo neutro
// y consistente con la de Hábitos; el color va en los chips de #tag, no en un
// tinte de toda la card. Tap en el cuerpo = editar inline.
// memo: en una lista, togglear un item no re-renderiza las demás tarjetas.
function ItemCard({ item, done, onToggle, onUpdate, showLens }: Props) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.text);
  const [startTime, setStartTime] = useState(item.startTime ?? '');
  const [endTime, setEndTime] = useState(item.endTime ?? '');
  const [reminderMode, setReminderMode] = useState<ReminderMode>(
    () => deriveReminderMode(item.reminderTime, item.startTime).mode,
  );
  const [reminderExact, setReminderExact] = useState(
    () => deriveReminderMode(item.reminderTime, item.startTime).exact,
  );

  // Tags adjuntos al evento (item_tags). El color de cada chip lo resuelve
  // TagChip vía useTags.colorOf. El nombre se muestra sin los #hashtags del texto.
  const tags = item.tags ?? [];
  const displayText = stripTags(item.text) || item.text;

  const commit = () => {
    const trimmed = text.trim();
    const start = startTime === '' ? undefined : startTime;
    // El fin solo se guarda si hay inicio y es posterior.
    const end = endTime !== '' && (!start || endTime > start) ? endTime : undefined;
    onUpdate({
      text: trimmed === '' ? item.text : trimmed,
      startTime: start,
      endTime: end,
      reminderTime: resolveReminderTime(reminderMode, reminderExact, start),
    });
    setEditing(false);
  };

  const openEdit = () => {
    setText(item.text);
    setStartTime(item.startTime ?? '');
    setEndTime(item.endTime ?? '');
    const r = deriveReminderMode(item.reminderTime, item.startTime);
    setReminderMode(r.mode);
    setReminderExact(r.exact);
    setEditing(true);
  };

  return (
    <div className="card">
      <CheckBox done={done} onToggle={onToggle} />

      {editing ? (
        <div className="card-body card-edit">
          <input
            className="inline-edit"
            value={text}
            autoFocus
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') setEditing(false);
            }}
          />

          <div className="field" style={{ marginTop: 10 }}>
            <span className="field-label">
              <Clock size={14} /> Hora
            </span>
            <div className="time-range">
              <TimePicker
                value={startTime}
                onChange={setStartTime}
                label="Hora de inicio"
                placeholder="Empieza"
              />
              <span className="time-range__sep">–</span>
              <TimePicker
                value={endTime}
                onChange={setEndTime}
                label="Hora de fin"
                placeholder="Termina"
                min={startTime || undefined}
              />
              <span className="time-range__hint">fin opcional</span>
            </div>
          </div>

          <div className="field">
            <span className="field-label">
              <Bell size={14} /> Recordatorio
            </span>
            <ReminderField
              mode={reminderMode}
              exact={reminderExact}
              hasStart={!!startTime}
              onModeChange={setReminderMode}
              onExactChange={setReminderExact}
            />
          </div>

          <div className="card-edit__actions">
            <button className="tpk-btn tpk-btn--cancel" onClick={() => setEditing(false)}>
              Cancelar
            </button>
            <button className="tpk-btn tpk-btn--confirm" onClick={commit}>
              <Check size={16} /> Listo
            </button>
          </div>
        </div>
      ) : (
        <div className="card-body" onClick={openEdit}>
          <div className={`card-text ${done ? 'done' : ''}`}>{displayText}</div>
          <div className="card-meta">
            {item.startTime && (
              <span className="meta-chip time">
                <Clock style={{ width: 13, height: 13 }} /> {timeRange(item.startTime, item.endTime)}
              </span>
            )}
            {item.reminderTime && (
              <span className="meta-chip">
                <Bell style={{ width: 13, height: 13 }} /> {fmtTime(item.reminderTime)}
              </span>
            )}
            {item.days && item.days.length > 0 && (
              <span className="meta-chip">
                {WEEKDAY_ORDER.filter((d) => item.days!.includes(d))
                  .map((d) => WEEKDAY_LABELS[d])
                  .join(' ')}
              </span>
            )}
            {tags.map((tag) => (
              <TagChip key={tag} tag={tag} />
            ))}
            {item.isHabit && (
              <span className="habit-dot">
                <Flame style={{ width: 13, height: 13 }} /> hábito
              </span>
            )}
            {showLens && <span className="lens-badge">{LENS_LABEL[lensOf(item)]}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

export default memo(ItemCard);
