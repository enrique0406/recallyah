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
import { pickBotNames } from '../../domain/bot-names';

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

  async findPrivateParticipations(userId: string): Promise<{
    participant: LeagueParticipantEntity;
    group: LeagueGroupEntity;
  }[]> {
    const rows = await this.prisma.leagueParticipant.findMany({
      where: { userId, isBot: false, group: { type: 'private' } },
      include: { group: true },
      orderBy: { lastSyncAt: 'desc' },
    });
    return rows.map((row) => ({ participant: toParticipant(row), group: toGroup(row.group) }));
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

  async getLifetimeRecoveredSeconds(userId: string): Promise<number> {
    const row = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { lifetimeRecoveredSeconds: true },
    });
    return row?.lifetimeRecoveredSeconds ?? 0;
  }

  async addLifetimeRecoveredSeconds(userId: string, secondsDelta: number): Promise<number> {
    if (secondsDelta <= 0) return this.getLifetimeRecoveredSeconds(userId);
    const row = await this.prisma.user.update({
      where: { id: userId },
      data: { lifetimeRecoveredSeconds: { increment: secondsDelta } },
      select: { lifetimeRecoveredSeconds: true },
    });
    return row.lifetimeRecoveredSeconds;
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
    // recoveredSeconds arranca en 0 para ESTE miembro. En grupos privados ese
    // contador no se vuelve a poner en cero: acumula para siempre. En globales
    // el reset ocurre al reseat de temporada (createGlobalGroupWithMembers).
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

  async profilesOf(userIds: string[]) {
    const rows = userIds.length
      ? await this.prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true, avatar: true } })
      : [];
    return new Map(rows.map((r) => [r.id, { name: r.name, avatar: r.avatar }]));
  }

  /** Los 5 rangos (Bronce … Maestro). Idempotente. */
  async ensureAllLeagues(): Promise<void> {
    const names = ['Bronce', 'Plata', 'Oro', 'Diamante', 'Maestro'];
    for (let i = 0; i < names.length; i++) {
      const tier = i + 1;
      await this.prisma.league.upsert({
        where: { tier },
        create: { name: names[i], tier, allowsPromotion: tier < names.length, allowsDemotion: tier > 1 },
        update: {},
      });
    }
  }

  /**
   * Personas que usaron la app hace poco y NO tienen lugar en una liga global
   * activa (llegaron a mitad de semana). Entran a Bronce en el reasiento.
   */
  async listActiveUnseatedUserIds(sinceDay: string): Promise<string[]> {
    const rows = await this.prisma.user.findMany({
      where: {
        appDays: { some: { day: { gte: sinceDay } } },
        leagueParticipations: { none: { group: { type: 'global', season: { status: 'active' } } } },
      },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  async filterActiveUserIds(userIds: string[], sinceDay: string): Promise<string[]> {
    if (userIds.length === 0) return [];
    const rows = await this.prisma.user.findMany({
      where: { id: { in: userIds }, appDays: { some: { day: { gte: sinceDay } } } },
      select: { id: true },
    });
    return rows.map((r) => r.id);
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

  async findSeasonCloseSnapshot(seasonId: string) {
    const season = await this.prisma.leagueSeason.findUnique({
      where: { id: seasonId },
      include: {
        league: true,
        groups: { where: { type: 'global' }, include: { members: true } },
      },
    });
    if (!season) return null;
    return {
      season: toSeason(season),
      league: toLeague(season.league),
      groups: season.groups.map((g) => ({ group: toGroup(g), members: g.members.map(toParticipant) })),
    };
  }

  async applySeasonClose(input: {
    seasonId: string;
    participantResults: { id: string; result: 'promoted' | 'demoted' | 'stayed' }[];
    transitions: {
      userId: string;
      leagueSeasonId: string;
      leagueId: string;
      result: 'promoted' | 'demoted' | 'stayed';
    }[];
  }) {
    return this.prisma.$transaction(async (tx) => {
      const closed = await tx.leagueSeason.updateMany({
        where: { id: input.seasonId, status: 'active' },
        data: { status: 'closed' },
      });
      if (closed.count === 0) return 'already_closed' as const;

      for (const row of input.participantResults) {
        await tx.leagueParticipant.update({
          where: { id: row.id },
          data: { result: row.result },
        });
      }
      if (input.transitions.length > 0) {
        await tx.leagueTransition.createMany({ data: input.transitions });
      }
      return 'closed' as const;
    });
  }

  async listExpiredActiveSeasons(now: Date) {
    const rows = await this.prisma.leagueSeason.findMany({
      where: { status: 'active', endsAt: { lte: now } },
      orderBy: { endsAt: 'asc' },
    });
    return rows.map(toSeason);
  }

  async listAllLeagues() {
    const rows = await this.prisma.league.findMany({ orderBy: { tier: 'asc' } });
    return rows.map(toLeague);
  }

  async findActiveSeason(leagueId: string) {
    const row = await this.prisma.leagueSeason.findFirst({
      where: { leagueId, status: 'active' },
      orderBy: { startsAt: 'desc' },
    });
    return row ? toSeason(row) : null;
  }

  async getLatestClosedSeasonWithMembers(leagueId: string) {
    const row = await this.prisma.leagueSeason.findFirst({
      where: { leagueId, status: 'closed' },
      orderBy: { endsAt: 'desc' },
      include: {
        league: true,
        groups: { where: { type: 'global' }, include: { members: true } },
      },
    });
    if (!row) return null;
    return {
      season: toSeason(row),
      league: toLeague(row.league),
      members: row.groups.flatMap((g) => g.members.map(toParticipant)),
    };
  }

  async createSeason(leagueId: string, startsAt: Date, endsAt: Date) {
    const row = await this.prisma.leagueSeason.create({
      data: { leagueId, startsAt, endsAt, status: 'active' },
    });
    return toSeason(row);
  }

  async countSeasonParticipants(seasonId: string) {
    return this.prisma.leagueParticipant.count({
      where: { group: { leagueSeasonId: seasonId, type: 'global' } },
    });
  }

  async createGlobalGroupWithMembers(seasonId: string, userIds: string[]) {
    await this.prisma.$transaction(async (tx) => {
      const group = await tx.leagueGroup.create({
        data: { type: 'global', leagueSeasonId: seasonId },
      });
      if (userIds.length === 0) return;
      const now = new Date();
      await tx.leagueParticipant.createMany({
        data: userIds.map((userId) => ({
          leagueGroupId: group.id,
          userId,
          isBot: false,
          recoveredSeconds: 0,
          lastSyncAt: now,
        })),
      });
    });
  }

  async listShortActiveGlobalGroups() {
    const rows = await this.prisma.leagueGroup.findMany({
      where: { type: 'global', season: { status: 'active' } },
      include: { _count: { select: { members: true } } },
    });
    return rows
      .filter((g) => g._count.members < LEAGUE_GROUP_CAP)
      .map((g) => ({ groupId: g.id, memberCount: g._count.members }));
  }

  async addBotsToGroup(groupId: string, count: number) {
    if (count <= 0) return;
    const now = new Date();
    const names = pickBotNames(count);
    await this.prisma.leagueParticipant.createMany({
      data: names.map((botName) => ({
        leagueGroupId: groupId,
        userId: null,
        isBot: true,
        botName,
        recoveredSeconds: 0,
        lastSyncAt: now,
      })),
    });
  }

  async listActiveBotsWithTier() {
    const rows = await this.prisma.leagueParticipant.findMany({
      where: {
        isBot: true,
        group: { type: 'global', season: { status: 'active' } },
      },
      include: { group: { include: { season: { include: { league: true } } } } },
    });
    return rows.flatMap((row) => {
      const tier = row.group.season?.league.tier;
      if (tier == null) return [];
      return [{ participantId: row.id, tier }];
    });
  }

  async bumpXp(participantId: string, delta: number) {
    if (delta === 0) return;
    await this.prisma.leagueParticipant.update({ where: { id: participantId }, data: { xp: { increment: delta } } });
  }

  async setXp(participantId: string, xp: number) {
    await this.prisma.leagueParticipant.update({ where: { id: participantId }, data: { xp, lastSyncAt: new Date() } });
  }

  async bumpRecoveredSeconds(participantId: string, delta: number) {
    if (delta === 0) return;
    await this.prisma.leagueParticipant.update({
      where: { id: participantId },
      data: { recoveredSeconds: { increment: delta } },
    });
  }
}
