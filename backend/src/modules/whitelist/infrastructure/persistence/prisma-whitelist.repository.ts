import { Injectable } from '@nestjs/common';
import type { WhitelistEntry as PrismaRow } from '@prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { WhitelistRepository } from '../../domain/whitelist.repository.port';
import type { JoinWhitelistData, WhitelistEntryEntity } from '../../domain/whitelist.entity';

function toDomain(row: PrismaRow): WhitelistEntryEntity {
  return {
    id: row.id,
    email: row.email,
    status: row.status,
    source: row.source,
    name: row.name,
    habit: row.habit,
    usesApp: row.usesApp,
    confirmationSent: row.confirmationSent,
    invitedAt: row.invitedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

@Injectable()
export class PrismaWhitelistRepository implements WhitelistRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string): Promise<WhitelistEntryEntity | null> {
    const row = await this.prisma.whitelistEntry.findUnique({ where: { email } });
    return row ? toDomain(row) : null;
  }

  async create(data: JoinWhitelistData): Promise<WhitelistEntryEntity> {
    const row = await this.prisma.whitelistEntry.create({
      data: {
        email: data.email,
        source: data.source ?? null,
        name: data.name ?? null,
        habit: data.habit ?? null,
        usesApp: data.usesApp ?? null,
      },
    });
    return toDomain(row);
  }

  async markConfirmationSent(id: string): Promise<void> {
    await this.prisma.whitelistEntry.update({ where: { id }, data: { confirmationSent: true } });
  }

  count(): Promise<number> {
    return this.prisma.whitelistEntry.count();
  }
}
