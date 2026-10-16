import { useTranslation } from 'react-i18next';
import { catalogColor, tagInk } from '@/domain/tags';
import { colorBackground } from '@/shared/tagBg';

// Tarjeta de evento de EJEMPLO: muestra cómo queda un evento con un color y su
// diseño (textura). Réplica fiel de la tarjeta real de la lista (fondo del color
// + chip del tag), para que el ejemplo sea lo que de verdad se va a ver, no un
// mockup aparte.
//
// Compartida por la vitrina de la tienda y el modal de elegir color.
export function ExampleEvent({
  color,
  rgb,
  title,
  tag,
  selected,
  onPick,
  disabled,
}: {
  color: string;
  rgb: string;
  title: string;
  tag: string;
  /** Marca el elegido (anillo). Solo aplica cuando es clickeable. */
  selected?: boolean;
  /** Si viene, la tarjeta es un botón que elige ese color. */
  onPick?: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const ink = tagInk(rgb);
  const clickable = !!onPick && !disabled;

  const content = (
    <>
      <span className="cpk-ev__check" style={{ borderColor: ink }} />
      <span className="cpk-ev__body">
        <span className="cpk-ev__title">{title}</span>
        <span
          className="tag-chip cpk-ev__chip"
          style={{ ...colorBackground(color, rgb), color: ink, borderColor: 'transparent' }}
        >
          #{tag}
        </span>
      </span>
    </>
  );

  const style = { ...colorBackground(color, rgb), color: ink };

  if (clickable) {
    return (
      <button
        type="button"
        className={`cpk-ev ${selected ? 'on' : ''}`}
        style={style}
        onClick={onPick}
        aria-pressed={selected}
        aria-label={t('general.tienda.usar', { name: catalogColor(color)?.name ?? color })}
      >
        {content}
      </button>
    );
  }

  // No clickeable: solo muestra (vitrina de la tienda).
  return (
    <div className="cpk-ev is-static" style={style} aria-hidden="true">
      {content}
    </div>
  );
}
