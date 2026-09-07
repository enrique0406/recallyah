import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import type { AuditLogQueryDto } from '../infrastructure/http/dto/admin-audit.dto';

export interface AuditLogEntry {
  id: string;
  action: string;
  // adminId / targetUserId nunca tienen FK (el rastro sobrevive al borrado de
  // cualquiera de las dos cuentas); por eso el email puede venir null.
  admin: { id: string; email: string | null };
  targetUser: { id: string; email: string | null };
  metadata: Prisma.JsonValue;
  createdAt: Date;
}

export interface AuditLogPage {
  entries: AuditLogEntry[];
  total: number;
  limit: number;
  offset: number;
}

const DEFAULT_LIMIT = 50;

// Lectura del registro de auditoría del backoffice. Solo lee audit_logs (que ya
// se escribe en cada mutación); resuelve los emails de admin y usuario afectado
// en una sola consulta extra por página.
@Injectable()
export class AdminAuditService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AuditLogQueryDto): Promise<AuditLogPage> {
    const limit = query.limit ?? DEFAULT_LIMIT;
    const offset = query.offset ?? 0;

    const where: Prisma.AuditLogWhereInput = {
      ...(query.targetUserId ? { targetUserId: query.targetUserId } : {}),
      ...(query.adminId ? { adminId: query.adminId } : {}),
      ...(query.action ? { action: query.action } : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    const ids = [...new Set(rows.flatMap((r) => [r.adminId, r.targetUserId]))];
    const users = ids.length
      ? await this.prisma.user.findMany({
          where: { id: { in: ids } },
          select: { id: true, email: true },
        })
      : [];
    const emailById = new Map(users.map((u) => [u.id, u.email]));

    return {
      entries: rows.map((r) => ({
        id: r.id,
        action: r.action,
        admin: { id: r.adminId, email: emailById.get(r.adminId) ?? null },
        targetUser: { id: r.targetUserId, email: emailById.get(r.targetUserId) ?? null },
        metadata: r.metadata ?? null,
        createdAt: r.createdAt,
      })),
      total,
      limit,
      offset,
    };
  }
}
