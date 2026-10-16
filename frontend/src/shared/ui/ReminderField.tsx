import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  return (
    <>
      <div className="chip-row">
        <button
          className={`chip ${mode === 'none' ? 'on' : ''}`}
          onClick={() => onModeChange('none')}
        >
          {t('routines.crear.sinAviso')}
        </button>
        {REMINDER_OFFSETS.map((o) => (
          <button
            key={o.key}
            className={`chip ${mode === o.key ? 'on' : ''}`}
            onClick={() => onModeChange(o.key)}
            disabled={!hasStart}
            title={hasStart ? undefined : t('rutina.crear.necesitaHora')}
          >
            {t(o.labelKey)}
          </button>
        ))}
        <button
          className={`chip ${mode === 'exact' ? 'on' : ''}`}
          onClick={() => onModeChange('exact')}
        >
          {t('routines.crear.horaExacta')}
        </button>
      </div>
      {mode === 'exact' && (
        <div style={{ marginTop: 8 }}>
          <TimePicker
            value={exact}
            onChange={onExactChange}
            label={t('rutina.crear.horaRecordatorio')}
            placeholder={t('rutina.crear.avisarA')}
          />
        </div>
      )}
      {!hasStart && mode !== 'none' && mode !== 'exact' && (
        <div className="tpk-warn" style={{ marginTop: 6 }}>
          {t('routines.crear.avisoNecesitaHora')}
        </div>
      )}
    </>
  );
}
