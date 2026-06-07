import type { ReactNode } from 'react';

export interface ChipOption<T> {
  value: T;
  label: ReactNode;
}

interface Props<T> {
  options: ChipOption<T>[];
  selected: T;
  onSelect: (value: T) => void;
  className?: string;
}

// Fila de chips seleccionables. Unifica los múltiples selectores "chip-row"
// repetidos en CreateSheet, HabitDetailScreen, filtros de Rutinas/Calendario.
export default function ChipRow<T extends string | number>({
  options,
  selected,
  onSelect,
  className,
}: Props<T>) {
  return (
    <div className={`chip-row${className ? ` ${className}` : ''}`}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          className={`chip ${selected === o.value ? 'on' : ''}`}
          onClick={() => onSelect(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
