import { useLayoutEffect, useMemo, useRef } from 'react';
import type { Item } from '@/domain/types';
import { useTranslation } from 'react-i18next';
import { addDays, startOfWeek, toDayKey, weekdayOf, WEEKDAY_ORDER } from '@/domain/dates';
import { weekdayShort } from '@/shared/utils/dateFormatters';
import { isScheduledOn } from '@/domain/lens';

const WEEKS_BEFORE = 2;
const WEEKS_AFTER = 2;

// Tira de días de Rutinas (L M M J V S D con sus números), gemela del WeekStrip
// del móvil: semanas que se deslizan de lado, arranca en la de hoy.
//   · día con un hábito completado → círculo naranja (racha);
//   · día en que se usó un PROTECTOR → círculo celeste (ver rutinas-v3-ejemplo.png).
//     TODO(protector): todavía no existe en el backend; nadie pasa `shieldDays`.
export default function WeekStrip({
  today,
  selected,
  onSelect,
  items,
  fireDays,
  shieldDays,
}: {
  today: string;
  selected: string;
  onSelect: (day: string) => void;
  items: readonly Item[];
  fireDays: ReadonlySet<string>;
  shieldDays?: ReadonlySet<string>;
}) {
  useTranslation(); // re-render al cambiar de idioma (letras de los días)
  const scrollRef = useRef<HTMLDivElement>(null);
  const weeks = useMemo(() => {
    const start = startOfWeek(addDays(new Date(), -7 * WEEKS_BEFORE));
    return Array.from({ length: WEEKS_BEFORE + WEEKS_AFTER + 1 }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)),
    );
    // Se recalcula si cambia el día (medianoche): la semana de "hoy" puede cambiar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today]);

  // Arranca mostrando la semana de hoy.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = WEEKS_BEFORE * el.clientWidth;
  }, [weeks]);

  return (
    <div className="weekstrip">
      <div className="weekstrip__head" aria-hidden="true">
        {WEEKDAY_ORDER.map((d) => (
          <span key={d}>{weekdayShort(d)}</span>
        ))}
      </div>
      <div className="weekstrip__scroll" ref={scrollRef}>
        {weeks.map((week) => (
          <div className="weekstrip__week" key={toDayKey(week[0])}>
            {week.map((date) => {
              const key = toDayKey(date);
              const isSelected = key === selected;
              const isToday = key === today;
              const shield = !!shieldDays?.has(key);
              const fire = !shield && fireDays.has(key);
              const hasItems = items.some((it) => isScheduledOn(it, weekdayOf(date)));
              const cls = [
                'weekstrip__day',
                isSelected && 'is-selected',
                !isSelected && isToday && 'is-today',
                !isSelected && fire && 'is-fire',
                !isSelected && shield && 'is-shield',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={key}
                  type="button"
                  className={cls}
                  aria-pressed={isSelected}
                  onClick={() => onSelect(key)}
                >
                  {date.getDate()}
                  {hasItems && !fire && !shield && !isSelected && <span className="weekstrip__dot" />}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
