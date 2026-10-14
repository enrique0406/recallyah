import type { CSSProperties } from 'react';

const OUTER =
  'M12,23c-4.4,0-8-3.6-8-8c0-3.2,2-5.8,4-8c0.5,2,1.5,3,2.5,3c-0.5-3,1-6,3.5-7.5c-0.5,2,0,4,1.5,5.5c2,2,4.5,4,4.5,7C20,19.4,16.4,23,12,23z';
const INNER =
  'M12,21c-2.5,0-4.5-2-4.5-4.5c0-1.6,0.9-2.9,1.8-4c0.3,1.1,1,1.6,1.6,1.4c-0.5-1.6,0.2-3.1,1.5-3.9c-0.2,1,0.1,1.9,0.8,2.6c1,1,2.3,2,2.3,3.9C15.5,19,14,21,12,21z';

// Misma llama que en mobile. `size`/`style` quedan para no romper los usos de lucide.
export function FlameIcon({
  size = 16,
  style,
  className,
}: {
  size?: number;
  style?: CSSProperties;
  className?: string;
}) {
  const width = Number(style?.width ?? size);
  const height = Number(style?.height ?? size);
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={['flame-icon', className].filter(Boolean).join(' ')}
      style={style}
    >
      <g className="flame-icon__pulse">
        <path fill="#ff9600" d={OUTER} />
        <path fill="#e8720c" d={INNER} />
      </g>
    </svg>
  );
}
