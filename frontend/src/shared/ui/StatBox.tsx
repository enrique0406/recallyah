import type { ReactNode } from 'react';

interface Props {
  value: ReactNode;
  label: string;
  suffix?: ReactNode;
}

// Caja de estadística (valor grande + etiqueta). Reemplaza el markup inline
// repetido en HabitDetailScreen y otras vistas.
export default function StatBox({ value, label, suffix }: Props) {
  return (
    <div className="stat-box">
      <div className="v">
        {value}
        {suffix}
      </div>
      <div className="k">{label}</div>
    </div>
  );
}
