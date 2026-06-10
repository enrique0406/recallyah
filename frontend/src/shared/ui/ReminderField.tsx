import TimePicker from '@/shared/ui/TimePicker';
import { REMINDER_OFFSETS, type ReminderMode } from '@/domain/reminder';

// Selector de recordatorio (presentacional, controlado por el padre): chips
// "Sin aviso" / "5 min antes" … + opción "Hora exacta" que abre el TimePicker
// (mismo diseño que la hora de inicio). Los offsets necesitan hora de inicio:
// si no hay, se deshabilitan.
interface Props {
  mode: ReminderMode;
  exact: string;
  hasStart: boolean;
  onModeChange: (m: ReminderMode) => void;
  onExactChange: (v: string) => void;
}

export default function ReminderField({
  mode,
  exact,
  hasStart,
  onModeChange,
  onExactChange,
}: Props) {
  return (
    <>
      <div className="chip-row">
        <button
          className={`chip ${mode === 'none' ? 'on' : ''}`}
          onClick={() => onModeChange('none')}
        >
          Sin aviso
        </button>
        {REMINDER_OFFSETS.map((o) => (
          <button
            key={o.key}
            className={`chip ${mode === o.key ? 'on' : ''}`}
            onClick={() => onModeChange(o.key)}
            disabled={!hasStart}
            title={hasStart ? undefined : 'Necesita una hora de inicio'}
          >
            {o.label}
          </button>
        ))}
        <button
          className={`chip ${mode === 'exact' ? 'on' : ''}`}
          onClick={() => onModeChange('exact')}
        >
          Hora exacta
        </button>
      </div>
      {mode === 'exact' && (
        <div style={{ marginTop: 8 }}>
          <TimePicker
            value={exact}
            onChange={onExactChange}
            label="Hora del recordatorio"
            placeholder="Avisar a las"
          />
        </div>
      )}
      {!hasStart && mode !== 'none' && mode !== 'exact' && (
        <div className="tpk-warn" style={{ marginTop: 6 }}>
          Elegí una hora de inicio para avisar “antes”.
        </div>
      )}
    </>
  );
}
