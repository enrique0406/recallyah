import Svg, { G, Path, Rect } from "react-native-svg";

// La llama congelada = el protector de racha (spec Parte 11, diseño de Oscar
// `03-assets/llama-congelada-protector.html`). Se usa en el modal del
// protector, en la tienda y donde se muestre un protector.
const FLAME =
  "M12,23c-4.4,0-8-3.6-8-8c0-3.2,2-5.8,4-8c0.5,2,1.5,3,2.5,3c-0.5-3,1-6,3.5-7.5c-0.5,2,0,4,1.5,5.5c2,2,4.5,4,4.5,7C20,19.4,16.4,23,12,23z";
const INNER =
  "M12,21c-2.5,0-4.5-2-4.5-4.5c0-1.6,0.9-2.9,1.8-4c0.3,1.1,1,1.6,1.6,1.4c-0.5-1.6,0.2-3.1,1.5-3.9c-0.2,1,0.1,1.9,0.8,2.6c1,1,2.3,2,2.3,3.9C15.5,19,14,21,12,21z";

export function FrozenFlameIcon({ size = 96 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96">
      <Path fill="#a5dcff" d="M24,68 L72,68 L70,75 L26,75 Z" />
      <Path fill="#a5dcff" d="M29,74 L36,74 L32.5,87 Z" />
      <Path fill="#a5dcff" d="M44,74 L51,74 L47.5,82 Z" />
      <Path fill="#a5dcff" d="M59,74 L66,74 L62.5,84 Z" />
      <G transform="translate(16.8 14) scale(2.6)">
        <Path d={FLAME} fill="#8fd3ff" stroke="#bfe8ff" strokeWidth={5 / 2.6} strokeLinejoin="round" />
        <Path d={FLAME} fill="#3db4f5" />
        <Path d={INNER} fill="#1a8fe0" />
      </G>
      <Path fill="#bfe9ff" d="M48,46 C51.5,51 54,54 54,57.5 A6,6 0 0 1 42,57.5 C42,54 44.5,51 48,46 Z" />
      <Rect x={27} y={38} width={6} height={6} rx={1} fill="#fff" transform="rotate(45 30 41)" />
      <Rect x={64} y={54} width={5} height={5} rx={1} fill="#fff" transform="rotate(45 66.5 56.5)" />
    </Svg>
  );
}
