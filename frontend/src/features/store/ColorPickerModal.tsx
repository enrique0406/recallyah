import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '@/shared/ui/Modal';
import { Check, Lock } from 'lucide-react';
import {
  BASE_COLORS,
  catalogColor,
  PAID_COLORS,
  SKU_CONFETI,
  SKU_NOCHE,
  SKU_RAYAS,
  SKU_TIERRA,
  rgbOf,
  tagInk,
  type TagColor,
} from '@/domain/tags';
import { colorBackground } from '@/shared/tagBg';
import { SKINS, skinSku } from '@/features/skins/catalog';
import { hueOf } from '@/features/skins/derive';
import { SkinBackground } from '@/features/skins/SkinBackground';
import { ExampleEvent } from './ExampleEvent';

// Los diseños, en orden. Básicos es el primero: gratis y sin textura.
interface Diseno {
  key: string;
  labelKey: string;
  sku?: string; // básicos no tiene sku (es gratis)
  colors: TagColor[];
}
const DISENOS: Diseno[] = [
  { key: 'base', labelKey: 'store.disenos.basicos', colors: BASE_COLORS },
  { key: SKU_CONFETI, labelKey: 'store.disenos.confeti', sku: SKU_CONFETI, colors: PAID_COLORS.filter((c) => c.sku === SKU_CONFETI) },
  { key: SKU_TIERRA, labelKey: 'store.disenos.tierra', sku: SKU_TIERRA, colors: PAID_COLORS.filter((c) => c.sku === SKU_TIERRA) },
  { key: SKU_NOCHE, labelKey: 'store.disenos.noche', sku: SKU_NOCHE, colors: PAID_COLORS.filter((c) => c.sku === SKU_NOCHE) },
  { key: SKU_RAYAS, labelKey: 'store.disenos.rayas', sku: SKU_RAYAS, colors: PAID_COLORS.filter((c) => c.sku === SKU_RAYAS) },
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
  const { t } = useTranslation();
  const [ejemplo, ...resto] = diseno.colors;
  const chip = tagName || t('store.stylePicker.etiquetaGenerica');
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
              title={t('store.eventPreview.tituloDemo')}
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
          <div className="cpk-more" role="radiogroup" aria-label={t('general.tienda.masColores', { name: t(diseno.labelKey) })}>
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
                  aria-label={tomado ? t('rutina.etiqueta.colorEnUso') : c.name ?? c.value}
                />
              );
            })}
          </div>
        )
      ) : (
        <button type="button" className="btn-primary cpk-get" onClick={() => diseno.sku && onLocked(diseno.sku)}>
          <Lock size={14} /> {t('store.stylePicker.conseguirEnTienda')}
        </button>
      )}
    </div>
  );
}

// Fila de SKINS de evento: miniaturas con el skin puesto (matiz del color
// elegido). Equipar es al toque y se persiste (onEquipSkin). Un skin no comprado
// va con candado → tienda. "Sin skin" = color plano. Solo se muestra al editar
// una etiqueta que YA existe (una nueva no tiene id al que equiparle nada).
function SkinRow({
  baseColor,
  equipped,
  ownedSkus,
  onEquip,
  onLocked,
}: {
  baseColor: string;
  equipped: string | null;
  ownedSkus: string[];
  onEquip: (skinId: string | null) => void;
  onLocked: (sku: string) => void;
}) {
  const { t } = useTranslation();
  const hue = hueOf(baseColor);
  const inkSin = tagInk(rgbOf(baseColor));
  return (
    <div className="cpk-skins" role="radiogroup" aria-label={t('store.stylePicker.skinDelEvento')}>
      <button
        type="button"
        role="radio"
        aria-checked={!equipped}
        className={`cpk-skin ${!equipped ? 'on' : ''}`}
        onClick={() => onEquip(null)}
      >
        <span className="cpk-skin__art" style={{ background: baseColor }}>
          <span className="cpk-skin__sin" style={{ color: inkSin }}>
            {t('store.stylePicker.sinSkin')}
          </span>
        </span>
      </button>
      {SKINS.map((sk) => {
        const owned = ownedSkus.includes(skinSku(sk.id));
        const on = equipped === sk.id;
        return (
          <button
            key={sk.id}
            type="button"
            role="radio"
            aria-checked={on}
            className={`cpk-skin ${on ? 'on' : ''}`}
            onClick={() => (owned ? onEquip(sk.id) : onLocked(skinSku(sk.id)))}
            aria-label={owned ? t(`store.skins.${sk.id}`) : t('general.tienda.enLaTienda', { name: t(`store.skins.${sk.id}`) })}
          >
            <span className="cpk-skin__art">
              <SkinBackground skin={sk} hue={hue} />
            </span>
            {!owned ? (
              <span className="cpk-skin__badge is-lock">
                <Lock size={12} />
              </span>
            ) : on ? (
              <span className="cpk-skin__badge is-on">
                <Check size={12} />
              </span>
            ) : null}
            <span className="cpk-skin__name">{sk.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function ColorPickerModal({
  title,
  tagName,
  current,
  takenColors,
  ownedSkus,
  currentSkinId,
  onPick,
  onEquipSkin,
  onClose,
  onLocked,
}: {
  title: string;
  tagName: string;
  current?: string;
  takenColors: Set<string>;
  ownedSkus: string[];
  /** Skin equipado del tag. `undefined` = tag nuevo → no se muestra la fila de skins. */
  currentSkinId?: string | null;
  onPick: (color: string) => void;
  onEquipSkin?: (skinId: string | null) => void;
  onClose: () => void;
  onLocked: (sku: string) => void;
}) {
  const { t } = useTranslation();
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
        <div className="cpk-tabs" role="tablist" aria-label={t('general.tienda.disenosColor')}>
          {DISENOS.map((d) => (
            <button
              key={d.key}
              type="button"
              role="tab"
              aria-selected={d.key === activo}
              className={`cpk-tab ${d.key === activo ? 'on' : ''}`}
              onClick={() => setActivo(d.key)}
            >
              {t(d.labelKey)}
              {!owned(d) && <Lock size={11} />}
            </button>
          ))}
        </div>

        {/* Skin del evento (solo al editar un tag existente). El matiz de la
            miniatura sigue al color elegido, así se ve cómo tintaría. */}
        {onEquipSkin && currentSkinId !== undefined && (
          <>
            <span className="cpk-skins__label">{t('store.stylePicker.skinDelEvento')}</span>
            <SkinRow
              baseColor={sel ?? current ?? BASE_COLORS[0].value}
              equipped={currentSkinId ?? null}
              ownedSkus={ownedSkus}
              onEquip={onEquipSkin}
              onLocked={onLocked}
            />
          </>
        )}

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
            {cambio ? t('store.stylePicker.elegido', { name: nombreSel ?? sel }) : t('store.stylePicker.elegirYAplicar')}
          </span>
          <div className="cpk-foot__actions">
            <button type="button" className="btn-ghost" onClick={onClose}>
              {t('common.cancelar')}
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={!cambio}
              onClick={() => sel && onPick(sel)}
            >
              {t('store.stylePicker.aplicar')}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
