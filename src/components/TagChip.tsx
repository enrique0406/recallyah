import { resolveTagColor, toTagColor, tagInk } from '../domain/tags';
import { useTagColors } from '../data/tagColors';

// Chip de #hashtag coloreado. El color sale del mapa global de tags (reactivo);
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
  const colors = useTagColors((s) => s.colors);
  const c = color ? toTagColor(color) : resolveTagColor(colors, tag);
  const ink = tagInk(c.rgb);
  // Pastel sólido con texto del mismo tono oscurecido (se lee en claro y oscuro);
  // seleccionado = invertido (relleno oscuro, texto claro).
  const style = active
    ? { background: ink, color: '#fff', borderColor: ink }
    : { background: c.value, color: ink, borderColor: 'transparent' };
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
