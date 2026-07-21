import { colorBackground } from '@/shared/tagBg';

// El helper de fondo+textura vive en `shared/tagBg` (lo comparten la tienda, el
// picker y el fondo de los eventos). Acá solo se usa para el círculo de muestra.

// Círculo de muestra (para el picker y la vitrina de la tienda).
export function ColorSwatch({
  value,
  rgb,
  size = 24,
  className,
}: {
  value: string;
  rgb: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={className}
      style={{
        ...colorBackground(value, rgb),
        width: size,
        height: size,
        borderRadius: '50%',
        display: 'inline-block',
      }}
    />
  );
}
