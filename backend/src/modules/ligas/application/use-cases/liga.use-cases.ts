import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomInviteCode } from '../../domain/invite-code';
import { LEAGUE_REPOSITORY, type LeagueRepository } from '../../domain/league.repository.port';
import type { MyLeagueStatus } from '../../domain/league.entity';
import { nearbyOf, rankParticipants } from '../../domain/ranking';

@Injectable()
export class GetMyLeagueStatusUseCase {
  constructor(@Inject(LEAGUE_REPOSITORY) private readonly repo: LeagueRepository) {}

  async execute(userId: string): Promise<MyLeagueStatus> {
    const global = await this.repo.findGlobalParticipation(userId);
    if (global) {
      const ranked = rankParticipants(await this.repo.listMembers(global.group.id));
      const me = ranked.find((p) => p.userId === userId) ?? null;
      return {
        group: global.group,
        league: global.league,
        season: global.season,
        me: me
          ? { ...me, lastSyncAt: global.participant.lastSyncAt, result: global.participant.result }
          : null,
        nearby: nearbyOf(ranked, userId),
      };
    }

    const priv = await this.repo.findLatestPrivateParticipation(userId);
    if (!priv) {
      return { group: null, league: null, season: null, me: null, nearby: [] };
    }
    const ranked = rankParticipants(await this.repo.listMembers(priv.group.id));
    const me = ranked.find((p) => p.userId === userId) ?? null;
    return {
      group: priv.group,
      league: null,
      season: null,
      me: me
        ? { ...me, lastSyncAt: priv.participant.lastSyncAt, result: priv.participant.result }
        : null,
      nearby: nearbyOf(ranked, userId),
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
    const global = await this.repo.findGlobalParticipation(userId);
    if (global) {
      return this.repo.addRecoveredSeconds(global.participant.id, Math.trunc(secondsDelta));
    }

    const priv = await this.repo.findLatestPrivateParticipation(userId);
    if (priv) {
      return this.repo.addRecoveredSeconds(priv.participant.id, Math.trunc(secondsDelta));
    }

    const seat = await this.repo.ensureBronzeGlobalSeat(userId);
    return this.repo.addRecoveredSeconds(seat.id, Math.trunc(secondsDelta));
  }
}

@Injectable()
export class CreatePrivateLeagueUseCase {
  constructor(@Inject(LEAGUE_REPOSITORY) private readonly repo: LeagueRepository) {}

  async execute(userId: string, name: string) {
    const trimmed = name.trim();
    if (!trimmed) throw new BadRequestException('El nombre no puede estar vacío.');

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

@Injectable()
export class RemoveMemberFromPrivateLeagueUseCase {
  constructor(@Inject(LEAGUE_REPOSITORY) private readonly repo: LeagueRepository) {}

  async execute(requesterId: string, leagueGroupId: string, targetUserId: string) {
    const group = await this.repo.findGroupById(leagueGroupId);
    if (!group) throw new NotFoundException('No hay un grupo con ese id.');
    if (group.type !== 'private' || group.createdByUserId !== requesterId) {
      throw new ForbiddenException('Solo el anfitrión puede sacar miembros.');
    }
    if (requesterId === targetUserId) {
      throw new BadRequestException('El anfitrión no puede sacarse a sí mismo.');
    }
    const removed = await this.repo.removeMember(group.id, targetUserId);
    if (!removed) throw new NotFoundException('Esa persona no está en el grupo.');
    return { ok: true as const };
  }
}
