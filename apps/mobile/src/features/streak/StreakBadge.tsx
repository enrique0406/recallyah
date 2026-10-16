import Svg, { Circle, Defs, LinearGradient, Path, Stop, Text as SvgText } from "react-native-svg";

// Insignia de racha (spec Parte 6, Oscar: "las 10 de rachas" = insignia grande,
// centrada, sin fondo, estilo TikTok). Una por hito: 10, 30, 50 y 100 días. Medalla
// con la llama y el número; el color sube de nivel con el hito.
export const STREAK_BADGES = [10, 30, 50, 100] as const;
export type StreakBadgeN = (typeof STREAK_BADGES)[number];

const TIER: Record<StreakBadgeN, { a: string; b: string; ring: string; ink: string }> = {
  10: { a: "#FFB25B", b: "#F2662B", ring: "#FFD9A8", ink: "#fff" },
  30: { a: "#7CC8FF", b: "#2F7FE0", ring: "#CDE9FF", ink: "#fff" },
  50: { a: "#FFE07A", b: "#E9A400", ring: "#FFF1BF", ink: "#5A3B00" },
  100: { a: "#C69BFF", b: "#6A2FD6", ring: "#E8D8FF", ink: "#fff" },
};

const FLAME =
  "M50,14 C56,26 70,34 70,52 A20,20 0 0 1 30,52 C30,42 36,36 38,28 C42,34 44,36 46,36 C44,28 46,20 50,14Z";

export function StreakBadge({ n, size = 160, locked = false }: { n: StreakBadgeN; size?: number; locked?: boolean }) {
  const c = locked ? { a: "#D9D2DD", b: "#B7AEBC", ring: "#ECE7EF", ink: "#fff" } : TIER[n];
  const id = `g${n}${locked ? "l" : ""}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c.a} />
          <Stop offset="1" stopColor={c.b} />
        </LinearGradient>
      </Defs>
      <Circle cx={50} cy={50} r={47} fill={c.ring} />
      <Circle cx={50} cy={50} r={41} fill={`url(#${id})`} />
      <Path d={FLAME} fill="rgba(255,255,255,0.28)" transform="translate(0 -6) scale(1)" />
      <SvgText x={50} y={62} fontSize={n >= 100 ? 26 : 30} fontWeight="800" fill={c.ink} textAnchor="middle">
        {n}
      </SvgText>
    </Svg>
  );
}
