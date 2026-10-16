import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Clock, Check } from '@/shared/ui/icons';

// Selector de hora propio (mapeado de MiniPestaña/TimePickerModal de Recallia,
// con los tokens de Recallyah). Trigger tipo "pill" que muestra "1:30pm" y abre
// un modal con columnas hora / minuto / am-pm. En móvil sube como bottom sheet.

interface Parts {
  h12: number;
  min: number;
  ampm: 'am' | 'pm';
}

function pad(n: number) {
  return n.toString().padStart(2, '0');
}

// "13:30" -> { h12: 1, min: 30, ampm: "pm" }
function parseValue(value: string): Parts | null {
  if (!value || !/^\d{1,2}:\d{2}$/.test(value)) return null;
  const [hRaw, mRaw] = value.split(':').map(Number);
  const ampm: 'am' | 'pm' = hRaw < 12 ? 'am' : 'pm';
  const h12 = hRaw % 12 || 12;
  return { h12, min: mRaw, ampm };
}

// { h12, min, ampm } -> "13:30"
function buildValue({ h12, min, ampm }: Parts): string {
  let h24: number;
  if (ampm === 'am') h24 = h12 === 12 ? 0 : h12;
  else h24 = h12 === 12 ? 12 : h12 + 12;
  return `${pad(h24)}:${pad(min)}`;
}

// Etiqueta legible para el trigger: "1:30pm".
// eslint-disable-next-line react-refresh/only-export-components -- helper junto al componente
export function formatHora(value: string): string | null {
  const p = parseValue(value);
  if (!p) return null;
  return `${p.h12}:${pad(p.min)}${p.ampm}`;
}

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);

interface ColumnProps {
  items: { value: number; label: string | number }[];
  selected: number;
  onSelect: (v: number) => void;
  ariaLabel: string;
}

// Columna desplazable; centra la opción seleccionada al abrir.
function PickerColumn({ items, selected, onSelect, ariaLabel }: ColumnProps) {
  const selectedRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'center' });
  }, []);
  return (
    <div className="tpk-col" role="listbox" aria-label={ariaLabel}>
      {items.map((it) => {
        const isSel = it.value === selected;
        return (
          <button
            key={it.value}
            type="button"
            ref={isSel ? selectedRef : null}
            role="option"
            aria-selected={isSel}
            className={`tpk-col__item${isSel ? ' is-selected' : ''}`}
            onClick={() => onSelect(it.value)}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

interface Props {
  value: string;
  onChange: (next: string) => void;
  label?: string;
  placeholder?: string;
  minuteStep?: number;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Hora mínima ("HH:MM"); si el draft queda antes, se deshabilita confirmar. */
  min?: string;
}

export default function TimePicker({
  value,
  onChange,
  label,
  placeholder = '--:--',
  minuteStep = 5,
  confirmLabel,
  cancelLabel,
  min,
}: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Parts>(
    () => parseValue(value) || { h12: 9, min: 0, ampm: 'am' },
  );

  const minutes: number[] = [];
  for (let m = 0; m < 60; m += minuteStep) minutes.push(m);

  const openModal = useCallback(() => {
    setDraft(parseValue(value) || { h12: 9, min: 0, ampm: 'am' });
    setOpen(true);
  }, [value]);

  // Bloquear scroll de fondo + cerrar con Escape mientras está abierto.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const draftValue = buildValue(draft);
  const tooEarly = !!min && draftValue < min;

  const confirm = () => {
    if (tooEarly) return;
    onChange(draftValue);
    setOpen(false);
  };

  const display = formatHora(value);

  const modal = (
    <div className="tpk-overlay" onMouseDown={() => setOpen(false)}>
      <div
        className="tpk-modal"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="tpk-modal__header">
          <Clock size={18} className="tpk-modal__icon" />
          <span>{label ?? t('general.hora')}</span>
        </div>
        <div className="tpk-modal__body">
          <div className="tpk-preview">{formatHora(draftValue)}</div>
          <div className="tpk-cols">
            <PickerColumn
              ariaLabel={t('general.hora')}
              selected={draft.h12}
              onSelect={(h12) => setDraft((d) => ({ ...d, h12 }))}
              items={HOURS.map((h) => ({ value: h, label: h }))}
            />
            <PickerColumn
              ariaLabel={t('general.minutos')}
              selected={draft.min}
              onSelect={(m) => setDraft((d) => ({ ...d, min: m }))}
              items={minutes.map((m) => ({ value: m, label: pad(m) }))}
            />
            <div className="tpk-col tpk-col--ampm">
              {(['am', 'pm'] as const).map((ap) => (
                <button
                  key={ap}
                  type="button"
                  className={`tpk-col__item${draft.ampm === ap ? ' is-selected' : ''}`}
                  onClick={() => setDraft((d) => ({ ...d, ampm: ap }))}
                >
                  {ap.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          {tooEarly && (
            <div className="tpk-warn">{t('routines.crear.avisoHoraFin')}</div>
          )}
        </div>
        <div className="tpk-modal__footer">
          <button type="button" className="tpk-btn tpk-btn--cancel" onClick={() => setOpen(false)}>
            {cancelLabel ?? t('common.cancelar')}
          </button>
          <button
            type="button"
            className="tpk-btn tpk-btn--confirm"
            onClick={confirm}
            disabled={tooEarly}
          >
            <Check size={16} />
            {confirmLabel ?? t('common.listo')}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button
        type="button"
        className="tpk-trigger"
        onClick={openModal}
        aria-label={label}
        aria-haspopup="dialog"
      >
        <Clock size={15} className="tpk-trigger__icon" />
        <span className={`tpk-trigger__text${display ? '' : ' is-placeholder'}`}>
          {display || placeholder}
        </span>
      </button>
      {open && typeof document !== 'undefined' && createPortal(modal, document.body)}
    </>
  );
}
