import { useState } from 'react';
import Modal from '@/shared/ui/Modal';
import { Lock } from 'lucide-react';
import {
  BASE_COLORS,
  catalogColor,
  PAID_COLORS,
  SKU_CONFETI,
  SKU_NOCHE,
  SKU_RAYAS,
  SKU_TIERRA,
  type TagColor,
} from '@/domain/tags';
import { colorBackground } from '@/shared/tagBg';
import { ExampleEvent } from './ExampleEvent';

// Los diseños, en orden. Básicos es el primero: gratis y sin textura.
interface Diseno {
  key: string;
  label: string;
  sku?: string; // básicos no tiene sku (es gratis)
  colors: TagColor[];
}
const DISENOS: Diseno[] = [
  { key: 'base', label: 'Básicos', colors: BASE_COLORS },
  { key: SKU_CONFETI, label: 'Confeti', sku: SKU_CONFETI, colors: PAID_COLORS.filter((c) => c.sku === SKU_CONFETI) },
  { key: SKU_TIERRA, label: 'Tierra', sku: SKU_TIERRA, colors: PAID_COLORS.filter((c) => c.sku === SKU_TIERRA) },
  { key: SKU_NOCHE, label: 'Noche', sku: SKU_NOCHE, colors: PAID_COLORS.filter((c) => c.sku === SKU_NOCHE) },
  { key: SKU_RAYAS, label: 'Rayas', sku: SKU_RAYAS, colors: PAID_COLORS.filter((c) => c.sku === SKU_RAYAS) },
];

function Panel({
  diseno,
  tagName,
  sel,
  currentColor,
  takenColors,
  owned,
  onSelect,
  onLocked,
}: {
  diseno: Diseno;
  tagName: string;
  /** Color marcado AHORA en el modal (selección local, aún sin aplicar). */
  sel?: string;
  /** Color realmente guardado del tag: nunca cuenta como "tomado por otro". */
  currentColor?: string;
  takenColors: Set<string>;
  owned: boolean;
  onSelect: (color: string) => void;
  onLocked: (sku: string) => void;
}) {
  const [ejemplo, ...resto] = diseno.colors;
  const chip = tagName || 'etiqueta';
  const estaTomado = (value: string) => takenColors.has(value) && value !== currentColor;

  return (
    <div className="cpk-panel">
      {/* Un evento de ejemplo con el diseño puesto. */}
      <div className={`cpk-panel__examples ${owned ? '' : 'is-locked'}`}>
        {ejemplo && (() => {
          const tomado = estaTomado(ejemplo.value);
          return (
            <ExampleEvent
              color={ejemplo.value}
              rgb={ejemplo.rgb}
              title="Gimnasio"
              tag={chip}
              selected={sel === ejemplo.value}
              disabled={!owned || tomado}
              onPick={owned && !tomado ? () => onSelect(ejemplo.value) : undefined}
            />
          );
        })()}
      </div>

      {owned ? (
        resto.length > 0 && (
          <div className="cpk-more" role="radiogroup" aria-label={`Más colores ${diseno.label}`}>
            {resto.map((c) => {
              const tomado = estaTomado(c.value);
              return (
                <button
                  key={c.value}
                  type="button"
                  role="radio"
                  aria-checked={sel === c.value}
                  disabled={tomado}
                  className={`cpk-dot ${sel === c.value ? 'on' : ''} ${tomado ? 'is-taken' : ''}`}
                  style={colorBackground(c.value, c.rgb)}
                  onClick={() => onSelect(c.value)}
                  aria-label={tomado ? 'Color ya en uso' : c.name ?? c.value}
                />
              );
            })}
          </div>
        )
      ) : (
        <button type="button" className="btn-primary cpk-get" onClick={() => diseno.sku && onLocked(diseno.sku)}>
          <Lock size={14} /> Conseguir en la tienda
        </button>
      )}
    </div>
  );
}

export default function ColorPickerModal({
  title,
  tagName,
  current,
  takenColors,
  ownedSkus,
  onPick,
  onClose,
  onLocked,
}: {
  title: string;
  tagName: string;
  current?: string;
  takenColors: Set<string>;
  ownedSkus: string[];
  onPick: (color: string) => void;
  onClose: () => void;
  onLocked: (sku: string) => void;
}) {
  // Selección LOCAL: switchear entre colores no toca la app; solo cambia el
  // marcado y el ejemplo de este modal. Recién "Aplicar" confirma (onPick).
  const [sel, setSel] = useState<string | undefined>(current);
  // Diseño abierto. Arranca en el que contiene el color actual (así se abre
  // mostrando el estilo que ya tenés), o en Básicos.
  const [activo, setActivo] = useState<string>(
    () => DISENOS.find((d) => d.colors.some((c) => c.value === current))?.key ?? 'base',
  );

  const disenoActivo = DISENOS.find((d) => d.key === activo) ?? DISENOS[0];
  const owned = (d: Diseno) => !d.sku || ownedSkus.includes(d.sku);
  const cambio = !!sel && sel !== current;
  const nombreSel = sel ? catalogColor(sel)?.name : undefined;

  return (
    <Modal title={title} onClose={onClose}>
      <div className="cpk">
        {/* Pestañas de diseño. Se ENVUELVEN (flex-wrap): nunca hay scroll
            horizontal. Se ve uno a la vez, elegido acá arriba. */}
        <div className="cpk-tabs" role="tablist" aria-label="Diseños de color">
          {DISENOS.map((d) => (
            <button
              key={d.key}
              type="button"
              role="tab"
              aria-selected={d.key === activo}
              className={`cpk-tab ${d.key === activo ? 'on' : ''}`}
              onClick={() => setActivo(d.key)}
            >
              {d.label}
              {!owned(d) && <Lock size={11} />}
            </button>
          ))}
        </div>

        <Panel
          diseno={disenoActivo}
          tagName={tagName}
          sel={sel}
          currentColor={current}
          takenColors={takenColors}
          owned={owned(disenoActivo)}
          onSelect={setSel}
          onLocked={onLocked}
        />

        <div className="cpk-foot">
          <span className="cpk-foot__hint">
            {cambio ? `Elegido: ${nombreSel ?? sel}` : 'Elegí un color y tocá Aplicar'}
          </span>
          <div className="cpk-foot__actions">
            <button type="button" className="btn-ghost" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={!cambio}
              onClick={() => sel && onPick(sel)}
            >
              Aplicar
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
