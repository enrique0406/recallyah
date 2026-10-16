import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { intlLocale } from '@/i18n/appI18n';
import { weekdayShort } from '@/shared/utils/dateFormatters';
import { Back, ChevronDown } from './icons';
import type { DayKey } from '@/domain/types';
import {
  WEEKDAY_ORDER,
  addDays,
  dayKeyToDate,
  startOfWeek,
  toDayKey,
  todayKey,
} from '@/domain/dates';

interface Props {
  value: DayKey;
  onChange: (key: DayKey) => void;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Celdas del mes visible: arranca en el lunes de la 1ª semana y completa
// semanas. 6 semanas cubren cualquier mes; se recorta a 5 si la última sobra.
function buildCells(viewMonth: Date): Date[] {
  const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  let cursor = startOfWeek(first);
  const cells: Date[] = [];
  for (let i = 0; i < 42; i++) {
    cells.push(cursor);
    cursor = addDays(cursor, 1);
  }
  if (cells[35].getMonth() !== viewMonth.getMonth()) return cells.slice(0, 35);
  return cells;
}

// Selector de fecha DESPLEGABLE (HTML/CSS puro, sin el datepicker nativo del SO).
// Un campo discreto muestra la fecha; al tocarlo cae un popover flotante con el
// mini-calendario. Cierra al elegir un día o al tocar fuera.
export default function DatePicker({ value, onChange }: Props) {
  const { t } = useTranslation();
  const base = value ? dayKeyToDate(value) : new Date();
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(
    () => new Date(base.getFullYear(), base.getMonth(), 1),
  );
  const ref = useRef<HTMLDivElement>(null);

  // Cerrar al tocar fuera.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const today = todayKey();
  const cells = buildCells(viewMonth);
  const monthLabel = viewMonth.toLocaleDateString(intlLocale(), { month: 'long', year: 'numeric' });
  const fieldLabel = value
    ? cap(dayKeyToDate(value).toLocaleDateString(intlLocale(), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }))
    : t('general.elegirFecha');

  const shift = (delta: number) =>
    setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));

  const pick = (key: DayKey) => {
    onChange(key);
    setOpen(false);
  };

  return (
    <div className="datepick" ref={ref}>
      <button
        type="button"
        className="datepick__field"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span className="datepick__value">{fieldLabel}</span>
        <ChevronDown
          className="datepick__caret"
          style={{ transform: open ? 'rotate(180deg)' : undefined }}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="datepick__pop"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
          >
            <div className="datepick__head">
              <button
                type="button"
                className="datepick__arrow"
                onClick={() => shift(-1)}
                aria-label={t('tabs.calendario.mesAnterior')}
              >
                <Back />
              </button>
              <span className="datepick__month">{monthLabel}</span>
              <button
                type="button"
                className="datepick__arrow"
                onClick={() => shift(1)}
                aria-label={t('tabs.calendario.mesSiguiente')}
              >
                <Back style={{ transform: 'rotate(180deg)' }} />
              </button>
            </div>

            <div className="datepick__dow">
              {WEEKDAY_ORDER.map((d, i) => (
                <span key={`${d}-${i}`}>{weekdayShort(d)}</span>
              ))}
            </div>

            <div className="datepick__days">
              {cells.map((date) => {
                const key = toDayKey(date);
                const inMonth = date.getMonth() === viewMonth.getMonth();
                const isToday = key === today;
                const isSelected = key === value;
                return (
                  <button
                    type="button"
                    key={key}
                    className={[
                      'datepick__day',
                      inMonth ? '' : 'is-out',
                      isToday ? 'is-today' : '',
                      isSelected ? 'is-selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => pick(key)}
                    aria-pressed={isSelected}
                    aria-label={date.toLocaleDateString(intlLocale(), {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    })}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
