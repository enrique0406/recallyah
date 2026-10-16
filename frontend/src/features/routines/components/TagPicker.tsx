import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useTags } from '@/data/tagStore';
import { MAX_TAGS_PRO } from '@/data/tagStore';
import { useProModal } from '@/data/proModal';
import { useStoreCatalog } from '@/features/store/useStoreCatalog';
import ColorPickerModal from '@/features/store/ColorPickerModal';
import { toTagColor, tagInk } from '@/domain/tags';
import { colorBackground } from '@/shared/tagBg';
import { FREE_LIMITS, isPro } from '@/shared/pro';
import { Check, TagIco } from '@/shared/ui/icons';

interface Props {
  // Nombres de tag ADJUNTOS a este evento. En creación arranca []; en edición
  // se precarga con item.tags. El componente no muta el evento: avisa por onChange.
  selected: string[];
  onChange: (names: string[]) => void;
}

// Selector de etiquetas del sheet del evento. DOS conceptos distintos y bien
// separados visualmente:
//   · el tag EXISTE en mis 5 (chip presente, en estado "disponible")
//   · el tag está ADJUNTADO a ESTE evento (chip relleno + check)
// Teclear #nuevo crea (color default) si hay cupo. El dot de cada chip abre la
// paleta para recolorear; los colores tomados por otro tag van deshabilitados.
// Qué está abierto en el modal de color: crear un tag nuevo, o recolorear uno
// que ya existe. Null = cerrado.
type PickerState =
  | { mode: 'new'; name: string }
  | { mode: 'recolor'; name: string }
  | null;

export default function TagPicker({ selected, onChange }: Props) {
  const { t } = useTranslation();
  const tags = useTags((s) => s.tags);
  const createTag = useTags((s) => s.createTag);
  const updateTagColor = useTags((s) => s.updateTagColor);
  const updateTagSkin = useTags((s) => s.updateTagSkin);
  const { ownedSkus } = useStoreCatalog();
  const navigate = useNavigate();

  const [input, setInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [picker, setPicker] = useState<PickerState>(null);

  const isAttached = (name: string) => selected.includes(name);

  const toggleAttach = (name: string) => {
    setNotice(null);
    onChange(isAttached(name) ? selected.filter((n) => n !== name) : [...selected, name]);
  };

  const attach = (name: string) => {
    if (!isAttached(name)) onChange([...selected, name]);
  };

  // Nombre normalizado que se está escribiendo, y si sería un tag NUEVO con cupo.
  const pending = input.trim().replace(/^#+/, '').trim().toLowerCase();
  const isNewPending = !!pending && !tags.some((t) => t.name === pending) && tags.length < 5;

  // Crear el tag pendiente con un color elegido (o el primero libre si no se
  // elige). Existe → adjunta. Sin cupo → aviso.
  const createWith = (color?: string) => {
    if (!pending) {
      setInput('');
      return;
    }
    if (tags.some((t) => t.name === pending)) {
      attach(pending);
      setInput('');
      setNotice(null);
      return;
    }
    const res = createTag(pending, color);
    if (res.ok) {
      attach(res.tag.name);
      setInput('');
      setNotice(null);
    } else if (res.reason === 'cap') {
      // Tope del plan gratis → el modal de Pro (igual que al crear el evento 16).
      // Un Pro que llena la paleta sí ve el aviso: ahí no hay nada que vender.
      if (isPro()) {
        setNotice(t('routines.tagPicker.maximo', { maxTags: MAX_TAGS_PRO }));
      } else {
        setNotice(t('routines.tagPicker.limiteGratis', { maxTags: FREE_LIMITS.tags }));
        useProModal.getState().show();
      }
    } else {
      setInput('');
    }
  };

  const applyColor = (name: string, color: string) => {
    const res = updateTagColor(name, color);
    if (!res.ok && res.reason === 'color-taken') {
      setNotice(t('rutina.etiqueta.colorEnUso'));
    } else {
      setNotice(null);
      setPicker(null);
    }
  };

  // Lo que el modal hace al elegir un color, según en qué modo se abrió.
  const onPickColor = (color: string) => {
    if (!picker) return;
    if (picker.mode === 'recolor') {
      applyColor(picker.name, color);
    } else {
      createWith(color); // crea el tag pendiente con ese color
      setPicker(null);
    }
  };

  // "Conseguir en la tienda": acción explícita, sí navega. Se pierde el tag a
  // medio escribir, pero el usuario decidió ir de compras.
  const goToStore = () => {
    setPicker(null);
    navigate('/tienda');
  };

  const takenColors = new Set(tags.map((t) => t.color));

  // Datos para el modal según el modo. En "new" el color actual es el primero
  // libre (lo que Enter usaría); en "recolor", el color del tag.
  const pickerName = picker?.name ?? '';
  const pickerCurrent =
    picker?.mode === 'recolor' ? tags.find((t) => t.name === picker.name)?.color : undefined;
  // Skins solo para un tag YA existente (recolor): uno nuevo aún no tiene id.
  const pickerSkinId =
    picker?.mode === 'recolor'
      ? tags.find((t) => t.name === picker.name)?.skinId ?? null
      : undefined;

  return (
    <div className="field">
      <span className="field-label">
        <TagIco size={14} /> {t('habits.detalle.etiquetas')}
      </span>

      {tags.length > 0 && (
        <div className="tagpick__chips">
          {tags.map((tag) => {
            const on = isAttached(tag.name);
            const ink = tagInk(toTagColor(tag.color).rgb);
            return (
              <span key={tag.name} className={`tagpick-chip ${on ? 'on' : ''}`}>
                <button
                  type="button"
                  className="tagpick-chip__dot"
                  style={colorBackground(tag.color, toTagColor(tag.color).rgb)}
                  onClick={() => setPicker({ mode: 'recolor', name: tag.name })}
                  aria-label={t('rutina.etiqueta.cambiarColorA11y', { name: tag.name })}
                />
                <button
                  type="button"
                  className="tagpick-chip__label"
                  style={on ? { background: tag.color, color: ink } : undefined}
                  onClick={() => toggleAttach(tag.name)}
                  aria-pressed={on}
                >
                  {on && <Check className="tagpick-chip__check" />}
                  #{tag.name}
                </button>
              </span>
            );
          })}
        </div>
      )}

      <div className="tagpick__new">
        <input
          className="tag-input"
          placeholder={t('routines.tagPicker.placeholder')}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              createWith();
            }
          }}
        />
        {/* Al escribir un tag nuevo: Enter lo crea con el primer color libre;
            este botón abre el modal para elegirle color (y estilo) a mano. */}
        {isNewPending && (
          <button
            type="button"
            className="tagpick__pick"
            onClick={() => setPicker({ mode: 'new', name: pending })}
          >
            {t('rutina.etiqueta.elegirColor')}
          </button>
        )}
      </div>

      {notice && <p className="tagpick__notice">{notice}</p>}

      {picker && (
        <ColorPickerModal
          title={t('rutina.etiqueta.colorDe', { name: pickerName })}
          tagName={pickerName}
          current={pickerCurrent}
          takenColors={takenColors}
          ownedSkus={ownedSkus}
          currentSkinId={pickerSkinId}
          onPick={onPickColor}
          onEquipSkin={
            picker.mode === 'recolor' ? (id) => updateTagSkin(picker.name, id) : undefined
          }
          onClose={() => setPicker(null)}
          onLocked={goToStore}
        />
      )}
    </div>
  );
}
