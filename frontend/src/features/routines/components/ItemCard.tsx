import { memo, useState, type CSSProperties } from 'react';
import type { Item } from '@/domain/types';
import { LENS_LABEL, lensOf } from '@/domain/lens';
import { WEEKDAY_LABELS, WEEKDAY_ORDER, timeRange } from '@/domain/dates';
import { Clock, Flame } from '@/shared/ui/icons';
import { resolveTagColor } from '@/domain/tags';
import { useTagColors } from '@/data/tagColors';
import TagChip from '@/shared/ui/TagChip';
import CheckBox from '@/shared/ui/CheckBox';

interface Props {
  item: Item;
  done: boolean;
  onToggle: () => void;
  onUpdate: (patch: Partial<Item>) => void;
  showLens?: boolean;
}

// Tarjeta de rutina: check + texto + hora/#tag. Tap en el cuerpo = editar inline.
// memo: en una lista, togglear un item no re-renderiza las demás tarjetas.
function ItemCard({ item, done, onToggle, onUpdate, showLens }: Props) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.text);
  const [startTime, setStartTime] = useState(item.startTime ?? '');
  const tagColors = useTagColors((s) => s.colors);

  // Tinte de la card según el color del #tag. El cómo (mezcla opaca por modo)
  // vive en CSS (.card.tagged) vía color-mix; aquí solo se pasa el color base.
  const tc = item.tag ? resolveTagColor(tagColors, item.tag) : null;
  const cardStyle = tc ? ({ ['--tag-color']: tc.value } as CSSProperties) : undefined;

  const commit = () => {
    const trimmed = text.trim();
    onUpdate({
      text: trimmed === '' ? item.text : trimmed,
      startTime: startTime === '' ? undefined : startTime,
    });
    setEditing(false);
  };

  return (
    <div className={`card ${tc ? 'tagged' : ''}`} style={cardStyle}>
      <CheckBox done={done} onToggle={onToggle} />

      {editing ? (
        <div className="card-body">
          <input
            className="inline-edit"
            value={text}
            autoFocus
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') setEditing(false);
            }}
            onBlur={commit}
          />
          <div className="card-meta" style={{ marginTop: 8 }}>
            <input
              type="time"
              className="tag-input"
              style={{ width: 'auto', padding: '6px 10px' }}
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              onBlur={commit}
            />
          </div>
        </div>
      ) : (
        <div
          className="card-body"
          onClick={() => {
            setText(item.text);
            setStartTime(item.startTime ?? '');
            setEditing(true);
          }}
        >
          <div className={`card-text ${done ? 'done' : ''}`}>{item.text}</div>
          <div className="card-meta">
            {item.startTime && (
              <span className="meta-chip time">
                <Clock style={{ width: 13, height: 13 }} /> {timeRange(item.startTime, item.endTime)}
              </span>
            )}
            {item.days && item.days.length > 0 && (
              <span className="meta-chip">
                {WEEKDAY_ORDER.filter((d) => item.days!.includes(d))
                  .map((d) => WEEKDAY_LABELS[d])
                  .join(' ')}
              </span>
            )}
            {item.tag && <TagChip tag={item.tag} />}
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
