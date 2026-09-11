import { BRONZE_TIER } from './league.constants';

// Segundos por hora de cron, por tier. El dado cae dentro del rango.
export const BOT_HOURLY_SECONDS: Record<number, readonly [number, number]> = {
  1: [30, 90],
  2: [45, 120],
  3: [55, 145],
  4: [68, 172],
  5: [80, 200],
};

export function rollBotHourlySeconds(tier: number, random: () => number = Math.random): number {
  const range = BOT_HOURLY_SECONDS[tier] ?? BOT_HOURLY_SECONDS[BRONZE_TIER];
  const [min, max] = range;
  return min + Math.floor(random() * (max - min + 1));
}
