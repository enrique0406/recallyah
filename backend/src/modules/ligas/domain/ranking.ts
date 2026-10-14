import type { LeagueParticipantEntity, RankedParticipant } from './league.entity';

// Ranking estable: más recoveredSeconds primero; empate por id.
export function rankParticipants(members: LeagueParticipantEntity[]): RankedParticipant[] {
  const sorted = [...members].sort((a, b) => {
    if (b.recoveredSeconds !== a.recoveredSeconds) return b.recoveredSeconds - a.recoveredSeconds;
    return a.id.localeCompare(b.id);
  });
  return sorted.map((p, i) => ({
    participantId: p.id,
    userId: p.userId,
    isBot: p.isBot,
    recoveredSeconds: p.recoveredSeconds,
    rank: i + 1,
    displayName: p.botName ?? null,
  }));
}

// 2 puestos arriba y 2 abajo del usuario, sin incluirse.
export function nearbyOf(ranked: RankedParticipant[], userId: string, span = 2): RankedParticipant[] {
  const idx = ranked.findIndex((p) => p.userId === userId);
  if (idx < 0) return [];
  return [...ranked.slice(Math.max(0, idx - span), idx), ...ranked.slice(idx + 1, idx + 1 + span)];
}
