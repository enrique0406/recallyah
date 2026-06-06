import type { Weekday } from '../domain/types';
import { WEEKDAY_LABELS, WEEKDAY_ORDER } from '../domain/dates';

interface Props {
  value: Weekday[];
  onChange: (days: Weekday[]) => void;
}

// Selector multi-select L M M J V S D (§6.2).
export default function DayPicker({ value, onChange }: Props) {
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
          {WEEKDAY_LABELS[d]}
        </button>
      ))}
    </div>
  );
}
