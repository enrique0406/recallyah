import { Clock } from 'lucide-react';
import { colorBackground } from '@/shared/tagBg';
import { rgbOf, tagInk } from '@/domain/tags';
import { SkinBackground } from './SkinBackground';
import { skinById } from './catalog';
import { hueOf, resolveRoles } from './derive';

// Mini tarjeta de EVENTO con un estilo puesto (check + título + hora), para la
// vitrina de la tienda y las miniaturas del picker. Port web de
// apps/mobile/src/features/skins/EventPreview.tsx. Si trae skin, dibuja el fondo
// del skin (matiz del color) con texto de resolveRoles; si no, color + textura.
export function SkinPreview({
  skinId,
  color = '#6C8EF5',
  title = 'Gimnasio',
  time = '7:00',
}: {
  skinId?: string | null;
  /** Color base: fondo plano + matiz de los tintables. */
  color?: string;
  title?: string;
  time?: string;
}) {
  const skin = skinId ? skinById(skinId) : null;
  const hue = hueOf(color);
  const roles = skin ? resolveRoles(skin, hue) : null;
  const ink = roles ? roles.text : tagInk(rgbOf(color));
  const textShadow = roles?.textShadow ? `0 1px 3px ${roles.textShadow}` : undefined;

  return (
    <div
      className="cpk-ev is-static skin-ev"
      style={{ ...(skin ? { background: color } : colorBackground(color, rgbOf(color))), color: ink }}
      aria-hidden="true"
    >
      {skin && <SkinBackground skin={skin} hue={hue} />}
      <span className="cpk-ev__check skin-ev__over" style={{ borderColor: ink }} />
      <span className="cpk-ev__body skin-ev__over">
        <span className="cpk-ev__title" style={{ textShadow }}>
          {title}
        </span>
        <span className="skin-ev__meta" style={{ color: roles ? roles.label : ink, textShadow }}>
          <Clock size={11} /> {time}
        </span>
      </span>
    </div>
  );
}
