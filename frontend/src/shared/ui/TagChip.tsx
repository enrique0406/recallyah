import { toTagColor, tagInk } from '@/domain/tags';
import { useTags } from '@/data/tagStore';
import { colorBackground } from '@/shared/tagBg';

// Chip de #hashtag coloreado. El color sale del store de tags (useTags, reactivo);
// con `color` (hex) se fuerza uno —útil para previsualizar en el formulario—.
export default function TagChip({
  tag,
  onClick,
  active,
  color,
}: {
  tag: string;
  onClick?: () => void;
  active?: boolean;
  color?: string;
}) {
  const colorOf = useTags((s) => s.colorOf);
  const c = color ? toTagColor(color) : colorOf(tag);
  const ink = tagInk(c.rgb);
  // Pastel sólido con texto del mismo tono oscurecido (se lee en claro y oscuro);
  // seleccionado = invertido (relleno oscuro, texto claro).
  //
  // La textura (si el color la tiene) va SOLO en el estado no-activo:
  // `colorBackground` pone el color de fondo y la trama encima. El activo es un
  // relleno oscuro sólido — ahí la textura no se leería y solo ensuciaría.
  const style = active
    ? { background: ink, color: '#fff', borderColor: ink }
    : { ...colorBackground(c.value, c.rgb), color: ink, borderColor: 'transparent' };
  return (
    <span
      className="tag-chip"
      style={{ ...style, borderWidth: 1, borderStyle: 'solid' }}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
    >
      #{tag}
    </span>
  );
}
