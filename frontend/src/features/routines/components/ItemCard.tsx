import { memo, useState } from 'react';
import type { Item } from '@/domain/types';
import { LENS_LABEL, lensOf, timesPerDayOf } from '@/domain/lens';
import { WEEKDAY_LABELS, WEEKDAY_ORDER, timeRange, fmtTime, todayKey } from '@/domain/dates';
import { Bell, Check, Clock, Flame } from '@/shared/ui/icons';
import { stripTags } from '@/domain/tags';
import { useTags } from '@/data/tagStore';
import { useStore } from '@/data/store';
import { completionCountOf } from '@/domain/metrics';
import { tagBackgroundStyle } from '@/shared/tagBg';
import { skinById } from '@/features/skins/catalog';
import { hueOf, resolveRoles } from '@/features/skins/derive';
import { SkinBackground } from '@/features/skins/SkinBackground';
import { useCompleteCheck } from '@/shared/hooks/useCompleteCheck';
import TagChip from '@/shared/ui/TagChip';
import TagPicker from '@/features/routines/components/TagPicker';
import CountCheck from '@/shared/ui/CountCheck';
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
  onUpdate: (patch: Partial<Item>) => void;
  // Reemplaza el set de tags del evento (item_tags) al confirmar la edición.
  onSetTags: (names: string[]) => void;
  showLens?: boolean;
}

// Tarjeta de rutina: check + texto + meta (hora / días / #tags). Estilo neutro
// y consistente con la de Hábitos; el color va en los chips de #tag, no en un
// tinte de toda la card. Tap en el cuerpo = editar inline.
// memo: en una lista, togglear un item no re-renderiza las demás tarjetas.
function ItemCard({ item, onUpdate, onSetTags, showLens }: Props) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.text);
  const [startTime, setStartTime] = useState(item.startTime ?? '');
  const [endTime, setEndTime] = useState(item.endTime ?? '');
  const [editTags, setEditTags] = useState<string[]>(item.tags ?? []);
  const [reminderMode, setReminderMode] = useState<ReminderMode>(
    () => deriveReminderMode(item.reminderTime, item.startTime).mode,
  );
  const [reminderExact, setReminderExact] = useState(
    () => deriveReminderMode(item.reminderTime, item.startTime).exact,
  );

  // Tags adjuntos al evento (item_tags). El color de cada chip lo resuelve
  // TagChip vía useTags.colorOf. El nombre se muestra sin los #hashtags del texto.
  const colorOf = useTags((s) => s.colorOf);
  const tags = item.tags ?? [];
  // Tag OBJETO del primero (para su skinId). Se selecciona del estado —no vía
  // colorOf— para que equipar/quitar un skin re-renderice la card al toque
  // (updateTagSkin crea un tag nuevo → cambia la referencia).
  const firstTag = useTags((s) => {
    const n = tags[0];
    return n ? s.tags.find((t) => t.name === n) : undefined;
  });
  const displayText = stripTags(item.text) || item.text;
  // Fondo con el/los color(es) de los tags (mismo criterio en toda la app).
  const cardStyle = editing
    ? undefined
    : tagBackgroundStyle(tags.map((t) => colorOf(t).value));

  // SKIN equipado del primer tag: se pinta sobre TODA la card, tintado por el
  // matiz del color del tag (misma regla que el móvil). Ink legible de los roles.
  const skin = !editing && firstTag?.skinId ? skinById(firstTag.skinId) : null;
  const skinHue = firstTag ? hueOf(firstTag.color) : 0;
  const roles = skin ? resolveRoles(skin, skinHue) : null;
  const cardStyleFinal =
    cardStyle && roles ? { ...cardStyle, color: roles.text } : cardStyle;

  // El CHECK abre el medio-modal de completado (registra la 1ª vez + sonido).
  // Igual para 1 o varias veces/día.
  const target = timesPerDayOf(item);
  const count = useStore((s) => completionCountOf(item.id, todayKey(), s.completions));
  const completeCheck = useCompleteCheck();
  const isDone = count >= target;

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
    // Tags: persistir SOLO si cambió el set (setItemTags reemplaza el set
    // completo; quitar un tag deja el evento sin ese link). Camino resiliente:
    // el item ya existe en el server, el PUT no tiene carrera.
    const prev = item.tags ?? [];
    const changed =
      editTags.length !== prev.length || editTags.some((t) => !prev.includes(t));
    if (changed) onSetTags(editTags);
    setEditing(false);
  };

  const openEdit = () => {
    setText(item.text);
    setStartTime(item.startTime ?? '');
    setEndTime(item.endTime ?? '');
    setEditTags(item.tags ?? []);
    const r = deriveReminderMode(item.reminderTime, item.startTime);
    setReminderMode(r.mode);
    setReminderExact(r.exact);
    setEditing(true);
  };

  return (
    <div
      className={`card ${cardStyle ? 'is-tagged' : ''} ${skin ? 'has-skin' : ''}`}
      style={cardStyleFinal}
    >
      {skin && <SkinBackground skin={skin} hue={skinHue} className="card-skin" />}
      <CountCheck count={count} target={target} onOpen={() => completeCheck(item)} />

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

          <TagPicker selected={editTags} onChange={setEditTags} />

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
          <div className={`card-text ${isDone ? 'done' : ''}`}>{displayText}</div>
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
