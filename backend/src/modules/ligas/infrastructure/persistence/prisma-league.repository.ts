import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import { BRONZE_NAME, BRONZE_TIER, LEAGUE_GROUP_CAP } from '../../domain/league.constants';
import type { LeagueRepository } from '../../domain/league.repository.port';
import type {
  LeagueEntity,
  LeagueGroupEntity,
  LeagueParticipantEntity,
  LeagueSeasonEntity,
} from '../../domain/league.entity';
import { toGroup, toLeague, toParticipant, toSeason } from './league.mapper';

@Injectable()
export class PrismaLeagueRepository implements LeagueRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findGlobalParticipation(userId: string): Promise<{
    participant: LeagueParticipantEntity;
    group: LeagueGroupEntity;
    season: LeagueSeasonEntity;
    league: LeagueEntity;
  } | null> {
    const row = await this.prisma.leagueParticipant.findFirst({
      where: {
        userId,
        isBot: false,
        group: {
          type: 'global',
          season: { status: 'active' },
        },
      },
      include: { group: { include: { season: { include: { league: true } } } } },
      orderBy: { lastSyncAt: 'desc' },
    });
    if (!row?.group?.season?.league) return null;
    return {
      participant: toParticipant(row),
      group: toGroup(row.group),
      season: toSeason(row.group.season),
      league: toLeague(row.group.season.league),
    };
  }

  async findLatestPrivateParticipation(userId: string): Promise<{
    participant: LeagueParticipantEntity;
    group: LeagueGroupEntity;
  } | null> {
    const row = await this.prisma.leagueParticipant.findFirst({
      where: { userId, isBot: false, group: { type: 'private' } },
      include: { group: true },
      orderBy: { lastSyncAt: 'desc' },
    });
    if (!row) return null;
    return { participant: toParticipant(row), group: toGroup(row.group) };
  }

  async listMembers(groupId: string): Promise<LeagueParticipantEntity[]> {
    const rows = await this.prisma.leagueParticipant.findMany({ where: { leagueGroupId: groupId } });
    return rows.map(toParticipant);
  }

  async findGroupByInviteCode(code: string): Promise<LeagueGroupEntity | null> {
    const row = await this.prisma.leagueGroup.findUnique({
      where: { inviteCode: code.toUpperCase() },
    });
    return row ? toGroup(row) : null;
  }

  async isMember(groupId: string, userId: string): Promise<boolean> {
    const n = await this.prisma.leagueParticipant.count({
      where: { leagueGroupId: groupId, userId },
    });
    return n > 0;
  }

  async addRecoveredSeconds(participantId: string, secondsDelta: number): Promise<LeagueParticipantEntity> {
    const row = await this.prisma.leagueParticipant.update({
      where: { id: participantId },
      data: {
        recoveredSeconds: { increment: secondsDelta },
        lastSyncAt: new Date(),
      },
    });
    return toParticipant(row);
  }

  async ensureBronzeGlobalSeat(userId: string): Promise<LeagueParticipantEntity> {
    const existing = await this.findGlobalParticipation(userId);
    if (existing) return existing.participant;

    return this.prisma.$transaction(async (tx) => {
      const league = await this.ensureBronzeLeague(tx);
      const season = await this.ensureActiveSeason(tx, league.id);
      const group = await this.findOrCreateOpenGlobalGroup(tx, season.id);
      const already = await tx.leagueParticipant.findFirst({
        where: { leagueGroupId: group.id, userId },
      });
      if (already) return toParticipant(already);
      const row = await tx.leagueParticipant.create({
        data: {
          leagueGroupId: group.id,
          userId,
          isBot: false,
          recoveredSeconds: 0,
          lastSyncAt: new Date(),
        },
      });
      return toParticipant(row);
    });
  }

  async createPrivateGroup(userId: string, inviteCode: string, name: string): Promise<LeagueGroupEntity> {
    const row = await this.prisma.leagueGroup.create({
      data: {
        type: 'private',
        name,
        leagueSeasonId: null,
        inviteCode: inviteCode.toUpperCase(),
        createdByUserId: userId,
      },
    });
    return toGroup(row);
  }

  async addMember(groupId: string, userId: string): Promise<LeagueParticipantEntity> {
    const row = await this.prisma.leagueParticipant.create({
      data: {
        leagueGroupId: groupId,
        userId,
        isBot: false,
        recoveredSeconds: 0,
        lastSyncAt: new Date(),
      },
    });
    return toParticipant(row);
  }

  async findGroupById(groupId: string): Promise<LeagueGroupEntity | null> {
    const row = await this.prisma.leagueGroup.findUnique({ where: { id: groupId } });
    return row ? toGroup(row) : null;
  }

  async removeMember(groupId: string, userId: string): Promise<boolean> {
    const res = await this.prisma.leagueParticipant.deleteMany({
      where: { leagueGroupId: groupId, userId, isBot: false },
    });
    return res.count > 0;
  }

  private async ensureBronzeLeague(tx: Prisma.TransactionClient) {
    const found = await tx.league.findUnique({ where: { tier: BRONZE_TIER } });
    if (found) return found;
    return tx.league.create({
      data: {
        name: BRONZE_NAME,
        tier: BRONZE_TIER,
        allowsPromotion: true,
        allowsDemotion: false,
      },
    });
  }

  private async ensureActiveSeason(tx: Prisma.TransactionClient, leagueId: string) {
    const found = await tx.leagueSeason.findFirst({
      where: { leagueId, status: 'active' },
      orderBy: { startsAt: 'desc' },
    });
    if (found) return found;
    const startsAt = new Date();
    const endsAt = new Date(startsAt.getTime() + 7 * 24 * 60 * 60 * 1000);
    return tx.leagueSeason.create({
      data: { leagueId, startsAt, endsAt, status: 'active' },
    });
  }

  private async findOrCreateOpenGlobalGroup(tx: Prisma.TransactionClient, seasonId: string) {
    const groups = await tx.leagueGroup.findMany({
      where: { type: 'global', leagueSeasonId: seasonId },
      include: { _count: { select: { members: true } } },
    });
    const open = groups.find((g) => g._count.members < LEAGUE_GROUP_CAP);
    if (open) return open;
    return tx.leagueGroup.create({
      data: { type: 'global', leagueSeasonId: seasonId },
    });
  }
}
