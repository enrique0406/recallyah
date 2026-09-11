import { LEAGUE_MOVE_SLOTS } from './league.constants';
import type { LeagueEntity, LeagueParticipantEntity, LeagueResult } from './league.entity';
import { rankParticipants } from './ranking';

export function assignGroupResults(
  members: LeagueParticipantEntity[],
  league: Pick<LeagueEntity, 'allowsPromotion' | 'allowsDemotion'>,
): { participant: LeagueParticipantEntity; result: LeagueResult }[] {
  const ranked = rankParticipants(members);
  const byId = new Map(members.map((m) => [m.id, m]));
  const n = ranked.length;
  const demoFrom = Math.max(0, n - LEAGUE_MOVE_SLOTS);

  return ranked.map((r, i) => {
    let result: LeagueResult = 'stayed';
    if (league.allowsPromotion && i < LEAGUE_MOVE_SLOTS) result = 'promoted';
    else if (league.allowsDemotion && i >= demoFrom) result = 'demoted';
    return { participant: byId.get(r.participantId)!, result };
  });
}

export function destinationTier(tier: number, result: LeagueResult): number {
  if (result === 'promoted') return tier + 1;
  if (result === 'demoted') return tier - 1;
  return tier;
}

export function chunkIds(ids: string[], size: number): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < ids.length; i += size) out.push(ids.slice(i, i + size));
  return out;
}
