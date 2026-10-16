import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { Item } from '@/domain/types';
import { itemKind } from '@/domain/types';
import { LENS_LABEL_KEY, lensOf, timesPerDayOf } from '@/domain/lens';
import { WEEKDAY_ORDER, timeRange, fmtTime, todayKey } from '@/domain/dates';
import { weekdayShort } from '@/shared/utils/dateFormatters';
import { Bell, Calendar, Clock, Flame, Folder, Lock } from '@/shared/ui/icons';
import { stripTags } from '@/domain/tags';
import { useTags } from '@/data/tagStore';
import { useStore } from '@/data/store';
import { useProModal } from '@/data/proModal';
import { completionCountOf } from '@/domain/metrics';
import { tagBackgroundStyle } from '@/shared/tagBg';
import { skinById } from '@/features/skins/catalog';
import { hueOf, resolveRoles } from '@/features/skins/derive';
import { SkinBackground } from '@/features/skins/SkinBackground';
import { useCompleteCheck } from '@/shared/hooks/useCompleteCheck';
import { notifyInfo } from '@/shared/ui/toast';
import TagChip from '@/shared/ui/TagChip';
import CountCheck from '@/shared/ui/CountCheck';

interface Props {
  item: Item;
  showLens?: boolean;
  /** Día que muestra la lista (YYYY-MM-DD). Por defecto, hoy. */
  day?: string;
  /** Día en que no se puede completar (igual que el móvil: futuro, o un hábito fuera de hoy). */
  locked?: boolean;
}

// Tarjeta de Rutinas, igual que ItemCard de la app: check contador + texto + meta
// (congelado / hora / recordatorio / días / #tags / hábito / evento / lente).
// Tocarla completa; mantenerla presionada abre el menú (SwipeRow) y la edición va
// por el formulario. La RUTINA (carpeta, spec) abre su pantalla de mini hábitos.
function ItemCard({ item, showLens, day, locked }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const colorOf = useTags((s) => s.colorOf);
  const tags = item.tags ?? [];
  const firstTag = useTags((s) => {
    const n = tags[0];
    return n ? s.tags.find((tg) => tg.name === n) : undefined;
  });
  const displayText = stripTags(item.text) || item.text;
  const cardStyle = tagBackgroundStyle(tags.map((tg) => colorOf(tg).value));
  const skin = firstTag?.skinId ? skinById(firstTag.skinId) : null;
  const skinHue = firstTag ? hueOf(firstTag.color) : 0;
  const roles = skin ? resolveRoles(skin, skinHue) : null;
  const cardStyleFinal = cardStyle && roles ? { ...cardStyle, color: roles.text } : cardStyle;

  const target = timesPerDayOf(item);
  const dayKey = day ?? todayKey();
  const count = useStore((s) => completionCountOf(item.id, dayKey, s.completions));
  const completeCheck = useCompleteCheck();
  const isDone = count >= target;

  const isRoutine = itemKind(item) === 'routine';
  const stepsDone = useStore((s) => {
    if (!isRoutine) return null;
    const own = s.steps.filter((st) => st.itemId === item.id);
    if (own.length === 0) return null;
    const done = own.filter(
      (st) => (s.stepCompletions.find((c) => c.stepId === st.id && c.day === dayKey)?.count ?? 0) >= st.sets,
    ).length;
    return `${done}/${own.length}`;
  });

  const onCheck = () => {
    if (item.frozen) {
      useProModal.getState().show();
      return;
    }
    if (locked) {
      // TODO(Parte 12): sonido del aviso cuando Oscar pase los archivos.
      if (dayKey > todayKey()) notifyInfo(t('rutina.diaFuturo'), { duration: 2500 });
      return;
    }
    completeCheck(item, dayKey);
  };

  const card = (
    <div
      className={`card ${cardStyle ? 'is-tagged' : ''} ${skin ? 'has-skin' : ''} ${isRoutine ? 'card--folder' : ''}`}
      style={cardStyleFinal}
    >
      {skin && <SkinBackground skin={skin} hue={skinHue} className="card-skin" />}
      <CountCheck count={count} target={target} onOpen={onCheck} />
      <div
        className="card-body"
        onClick={isRoutine ? () => navigate(`/rutinas/${item.id}?dia=${dayKey}`) : onCheck}
      >
        <div className={`card-text ${isDone ? 'done' : ''}`}>{displayText}</div>
        <div className="card-meta">
          {item.frozen && (
            <span className="meta-chip">
              <Lock style={{ width: 13, height: 13 }} /> {t('tabs.habitRow.congelado')}
            </span>
          )}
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
              {WEEKDAY_ORDER.filter((d) => item.days!.includes(d)).map(weekdayShort).join(' ')}
            </span>
          )}
          {tags.map((tag) => (
            <TagChip key={tag} tag={tag} />
          ))}
          {item.isHabit && (
            <span className="habit-dot">
              <Flame style={{ width: 13, height: 13 }} /> {t('routines.item.habito')}
            </span>
          )}
          {item.date && (
            <span className="meta-chip">
              <Calendar style={{ width: 13, height: 13 }} /> {t('routines.item.evento')}
            </span>
          )}
          {isRoutine && (
            <span className="habit-dot">
              <Folder style={{ width: 13, height: 13 }} />{' '}
              {stepsDone ? t('rutina.carpetaProgreso', { progreso: stepsDone }) : t('rutina.carpeta')}
            </span>
          )}
          {showLens && <span className="lens-badge">{t(LENS_LABEL_KEY[lensOf(item)])}</span>}
        </div>
      </div>
    </div>
  );

  if (!isRoutine) return card;
  // Carpeta: la pestaña va arriba a la izquierda, del mismo color que la tarjeta.
  return (
    <div className="card-folder">
      <span className="card-folder__tab" style={cardStyle} aria-hidden="true" />
      {card}
    </div>
  );
}

export default memo(ItemCard);
