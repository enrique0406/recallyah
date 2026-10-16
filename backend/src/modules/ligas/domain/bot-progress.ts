import { BRONZE_TIER } from './league.constants';

// Cuántas HORAS de "tiempo recuperado" acumula un bot por día, por tier. La idea
// (de producto): un humano duerme ~8 h, así que ~8 h son la base, y se le suman
// horas extra según el tier. El tope se queda por debajo de 24 h para que un
// usuario constante pueda superar al mejor bot y termine compitiendo con reales.
//   1 Bronce  8–15 h/día   (promedio ~11.5)
//   2 Plata   10–16
//   3 Oro      12–17
//   4 Diamante 13–18
//   5 Maestro  14–19
export const BOT_DAILY_HOURS: Record<number, readonly [number, number]> = {
  1: [8, 15],
  2: [10, 16],
  3: [12, 17],
  4: [13, 18],
  5: [14, 19],
};

// El scheduler corre cada hora (24 tiradas/día). Para que la suma del día caiga
// dentro del rango de horas del tier, cada tirada reparte 1/24 de ese rango:
//   segundos/hora = horas/día × 3600 / 24 = horas/día × 150
// Como cada bot tira su propio dado cada hora, 14 bots del mismo grupo divergen y
// terminan todos con un total distinto.
const HOURS_TO_HOURLY_SECONDS = 3600 / 24; // 150

export const BOT_HOURLY_SECONDS: Record<number, readonly [number, number]> = Object.fromEntries(
  Object.entries(BOT_DAILY_HOURS).map(([tier, [minH, maxH]]) => [
    Number(tier),
    [Math.round(minH * HOURS_TO_HOURLY_SECONDS), Math.round(maxH * HOURS_TO_HOURLY_SECONDS)] as const,
  ]),
) as Record<number, readonly [number, number]>;

export function rollBotHourlySeconds(tier: number, random: () => number = Math.random): number {
  const range = BOT_HOURLY_SECONDS[tier] ?? BOT_HOURLY_SECONDS[BRONZE_TIER];
  const [min, max] = range;
  return min + Math.floor(random() * (max - min + 1));
}

// XP por hora de un bot (las ligas compiten por XP desde el 15 oct). Una persona
// constante gana ~45 XP al día (5 por hábito, 10 por rutina); los bots de rangos
// altos rinden más. Promedio diario ≈ 24 × (min+max)/2: Bronce ~36, Plata ~48,
// Oro ~60, Diamante ~72, Maestro ~84.
export const BOT_HOURLY_XP: Record<number, readonly [number, number]> = {
  1: [0, 3],
  2: [1, 3],
  3: [1, 4],
  4: [2, 4],
  5: [2, 5],
};

export function rollBotHourlyXp(tier: number, random: () => number = Math.random): number {
  const [min, max] = BOT_HOURLY_XP[tier] ?? BOT_HOURLY_XP[BRONZE_TIER];
  return min + Math.floor(random() * (max - min + 1));
}
