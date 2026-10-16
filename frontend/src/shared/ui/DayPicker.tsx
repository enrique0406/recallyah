import type { Weekday } from '@/domain/types';
import { useTranslation } from 'react-i18next';
import { WEEKDAY_ORDER } from '@/domain/dates';
import { weekdayShort } from '@/shared/utils/dateFormatters';

interface Props {
  value: Weekday[];
  onChange: (days: Weekday[]) => void;
}

// Selector multi-select L M M J V S D (§6.2).
export default function DayPicker({ value, onChange }: Props) {
  useTranslation(); // re-render al cambiar de idioma
  const toggle = (d: Weekday) => {
    onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d]);
  };
  return (
    <div className="daypicker">
      {WEEKDAY_ORDER.map((d) => (
        <button
          key={d}
          type="button"
          className={`day-cell ${value.includes(d) ? 'on' : ''}`}
          onClick={() => toggle(d)}
        >
          {weekdayShort(d)}
        </button>
      ))}
    </div>
  );
}
