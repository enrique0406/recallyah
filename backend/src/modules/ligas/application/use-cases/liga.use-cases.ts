import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomInviteCode } from '../../domain/invite-code';
import type {
  LeagueBoard,
  LeagueEntity,
  LeagueGroupEntity,
  LeagueParticipantEntity,
  LeagueSeasonEntity,
  MyLeagueStatus,
} from '../../domain/league.entity';
import { LEAGUE_REPOSITORY, type LeagueRepository } from '../../domain/league.repository.port';
import { rankParticipants } from '../../domain/ranking';
import { isCleanName } from '../../domain/name-moderation';
import { applyTierMultiplier, BRONZE_TIER } from '../../domain/league.constants';
import { globalPodiumTable } from '../../domain/league-rewards';
import type { LeaguePodiumPayout } from '../../domain/league.entity';

@Injectable()
export class GetMyLeagueStatusUseCase {
  constructor(@Inject(LEAGUE_REPOSITORY) private readonly repo: LeagueRepository) {}

  async execute(userId: string): Promise<MyLeagueStatus> {
    const [globalSeat, privates, lifetimeRecoveredSeconds] = await Promise.all([
      this.repo.findGlobalParticipation(userId),
      this.repo.findPrivateParticipations(userId),
      this.repo.getLifetimeRecoveredSeconds(userId),
    ]);

    const global = globalSeat
      ? await this.board(
          userId,
          globalSeat.participant,
          globalSeat.group,
          globalSeat.league,
          globalSeat.season,
        )
      : null;

    const privateBoards: LeagueBoard[] = [];
    for (const seat of privates) {
      privateBoards.push(await this.board(userId, seat.participant, seat.group, null, null));
    }

    return { lifetimeRecoveredSeconds, global, privates: privateBoards };
  }

  private async board(
    userId: string,
    participant: LeagueParticipantEntity,
    group: LeagueGroupEntity,
    league: LeagueEntity | null,
    season: LeagueSeasonEntity | null,
  ): Promise<LeagueBoard> {
    const ranked = rankParticipants(await this.repo.listMembers(group.id));
    const me = ranked.find((p) => p.userId === userId) ?? null;
    const isGlobal = group.type === 'global' && league != null;
    const payouts: LeaguePodiumPayout[] = isGlobal ? globalPodiumTable(league.tier) : [];
    return {
      group,
      league,
      season,
      me: me ? { ...me, lastSyncAt: participant.lastSyncAt, result: participant.result } : null,
      ranking: ranked,
      nearby: ranked,
      payouts,
      hoursReset: isGlobal ? 'weekly' : 'never',
    };
  }
}

@Injectable()
export class SyncRecoveredTimeUseCase {
  constructor(@Inject(LEAGUE_REPOSITORY) private readonly repo: LeagueRepository) {}

  async execute(userId: string, secondsDelta: number) {
    if (!Number.isFinite(secondsDelta) || secondsDelta < 0) {
      throw new BadRequestException('secondsDelta debe ser un entero ≥ 0.');
    }
    const delta = Math.trunc(secondsDelta);
    if (delta > 0) {
      await this.repo.addLifetimeRecoveredSeconds(userId, delta);
    }
    const [global, privates] = await Promise.all([
      this.repo.findGlobalParticipation(userId),
      this.repo.findPrivateParticipations(userId),
    ]);

    let globalSeat = global?.participant ?? null;
    let globalTier = global?.league.tier ?? null;

    // Sin asiento en ninguna liga: entra a Bronce (x1.0). Si ya tiene privadas
    // y todavía no global, no inventamos Bronce: ese caso ya existía.
    if (!globalSeat && privates.length === 0) {
      globalSeat = await this.repo.ensureBronzeGlobalSeat(userId);
      globalTier = BRONZE_TIER;
    }

    const updated = [];
    if (globalSeat) {
      const applied = applyTierMultiplier(delta, globalTier ?? BRONZE_TIER);
      updated.push(await this.repo.addRecoveredSeconds(globalSeat.id, applied));
    }
    for (const seat of privates) {
      updated.push(await this.repo.addRecoveredSeconds(seat.participant.id, delta));
    }
    return { updated: updated.length, participants: updated };
  }
}

@Injectable()
export class CreatePrivateLeagueUseCase {
  constructor(@Inject(LEAGUE_REPOSITORY) private readonly repo: LeagueRepository) {}

  async execute(userId: string, name: string) {
    const trimmed = name.trim();
    if (!trimmed) throw new BadRequestException('El nombre no puede estar vacío.');
    // El usuario puede inventar el nombre, pero no uno indebido (sexual/insulto).
    // El cliente valida igual; acá es la fuente de verdad.
    if (!isCleanName(trimmed)) throw new BadRequestException('Ese nombre no está permitido.');

    let group = null;
    for (let i = 0; i < 8; i++) {
      try {
        group = await this.repo.createPrivateGroup(userId, randomInviteCode(), trimmed);
        break;
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue;
        throw e;
      }
    }
    if (!group) throw new BadRequestException('No se pudo generar un código de invitación.');
    await this.repo.addMember(group.id, userId);
    return { group, inviteCode: group.inviteCode };
  }
}

@Injectable()
export class JoinPrivateLeagueUseCase {
  constructor(@Inject(LEAGUE_REPOSITORY) private readonly repo: LeagueRepository) {}

  async execute(userId: string, inviteCode: string) {
    const code = inviteCode.trim().toUpperCase();
    const group = await this.repo.findGroupByInviteCode(code);
    if (!group || group.type !== 'private') {
      throw new NotFoundException('No hay una liga con ese código.');
    }
    if (await this.repo.isMember(group.id, userId)) {
      return { group, alreadyMember: true };
    }
    await this.repo.addMember(group.id, userId);
    return { group, alreadyMember: false };
  }
}
