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
import { LeagueXpService } from '../league-xp.service';

@Injectable()
export class GetMyLeagueStatusUseCase {
  constructor(
    private readonly xp: LeagueXpService,
    @Inject(LEAGUE_REPOSITORY) private readonly repo: LeagueRepository,
  ) {}

  async execute(userId: string): Promise<MyLeagueStatus> {
    // XP de la semana al día antes de armar la tabla.
    await this.xp.syncUser(userId);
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

    return { lifetimeRecoveredSeconds, global, privates: privateBoards, proximaLiga: global ? null : await this.nextStart() };
  }

  /** Próximo lunes: fin de la temporada activa de Bronce o, si no hay, el lunes que viene. */
  private async nextStart(): Promise<string> {
    const bronze = (await this.repo.listAllLeagues()).find((l) => l.tier === BRONZE_TIER);
    const active = bronze ? await this.repo.findActiveSeason(bronze.id) : null;
    if (active && active.endsAt.getTime() > Date.now()) return active.endsAt.toISOString();
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() + (((8 - d.getUTCDay()) % 7) || 7));
    return d.toISOString();
  }

  private async board(
    userId: string,
    participant: LeagueParticipantEntity,
    group: LeagueGroupEntity,
    league: LeagueEntity | null,
    season: LeagueSeasonEntity | null,
  ): Promise<LeagueBoard> {
    const ranked0 = rankParticipants(await this.repo.listMembers(group.id));
    // Cada persona con el nombre que eligió y su foto (spec 5.1), nunca "Participante".
    const profiles = await this.repo.profilesOf(ranked0.flatMap((r) => (r.userId ? [r.userId] : [])));
    const ranked = ranked0.map((r) => {
      const pr = r.userId ? profiles.get(r.userId) : undefined;
      return pr ? { ...r, displayName: pr.name, avatar: pr.avatar } : r;
    });
    const me = ranked.find((p) => p.userId === userId) ?? null;
    const isGlobal = group.type === 'global' && league != null;
    const payouts: LeaguePodiumPayout[] = isGlobal ? globalPodiumTable() : [];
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
    // Ya NO se crea un lugar a mitad de semana (spec 5.1): quien llega espera al
    // lunes (cuenta regresiva) y entra en el reasiento de la temporada nueva.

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
