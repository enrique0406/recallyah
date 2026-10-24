import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export type GymAuditSource = 'admin' | 'board';

export interface GymHistoryEvent {
  id: string;
  createdAt: Date;
  source: GymAuditSource;
  actorEmail: string;
  action: string;
  summary: string;
  /** Si este hecho todavía se puede deshacer (p. ej. un cliente eliminado que sigue eliminado). */
  restore?: { kind: string; id: string };
}

// Rótulos en español de cada `action` guardada en GymAuditLog. Vive acá (no en
// el frontend) porque Recallyah Admin y Recallyah Board muestran el MISMO
// historial y no deben poder desincronizarse en cómo lo redactan.
const LABELS: Record<string, (m: Record<string, unknown>) => string> = {
  'staff.add': (m) => `Agregó a ${m.email} como ${roleLabel(m.role)}`,
  'staff.role': (m) => `Cambió el cargo de ${m.email} a ${roleLabel(m.role)}`,
  'staff.permissions': (m) => `Cambió los permisos de ${m.email}`,
  'staff.remove': (m) => `Desactivó a ${m.email}`,
  'staff.reactivate': (m) => `Reactivó a ${m.email}`,
  'member.add': (m) => `Agregó al cliente ${m.name}`,
  'member.remove': (m) => `Eliminó al cliente ${m.name}`,
  'exercise.remove': (m) => `Eliminó el ejercicio ${m.name}`,
  'routine.archive': (m) => `Archivó la rutina ${m.name}`,
  'question.archive': (m) => `Archivó la pregunta "${m.text}"`,
  'measurement.remove': (m) => `Eliminó una medición de ${m.name} (${m.date})`,
  'gym.update': () => 'Actualizó los datos del gimnasio',
  'qr.rotate': () => 'Revocó el QR y generó uno nuevo',
  'gym.create': () => 'Recallyah creó este negocio',
  'gym.billing': (m) => (m.paidUntil ? `Recallyah marcó el cobro hasta ${m.paidUntil}` : 'Recallyah actualizó el cobro'),
  'gym.disable': () => 'Recallyah suspendió el gimnasio',
  'gym.enable': () => 'Recallyah reactivó el gimnasio',
  'branch.plan': (m) => `Recallyah cambió el plan de "${m.branchName}" a ${m.plan}`,
};

function roleLabel(role: unknown): string {
  const map: Record<string, string> = { OWNER: 'Dueño', MANAGER: 'Encargado', TRAINER: 'Entrenador' };
  return map[String(role)] ?? String(role);
}

// ── Qué se puede "restaurar" desde el Historial ─────────────────────────────
// Escalable a propósito: cada hecho reversible se da de alta UNA vez acá
// (qué dato del metadata guarda el id, y cómo saber si TODAVÍA sigue
// eliminado/archivado hoy — si no, el botón no tiene sentido y no aparece).
// Agregar un nuevo tipo reversible es sumar una fila a este mapa; el permiso
// que hace falta para apretar el botón lo decide el frontend (es el MISMO
// permiso que ya protege la ruta real de restaurar).
interface RestoreKind {
  metaKey: string;
  stillActive(prisma: PrismaService, gymId: string, ids: string[]): Promise<Set<string>>;
}

const asSet = <T extends { id: string }>(rows: T[]) => new Set(rows.map((r) => r.id));

const RESTORE_KINDS: Record<string, RestoreKind> = {
  'member.remove': {
    metaKey: 'memberId',
    stillActive: async (prisma, gymId, ids) => asSet(await prisma.gymMember.findMany({ where: { id: { in: ids }, gymId, deletedAt: { not: null } }, select: { id: true } })),
  },
  'staff.remove': {
    metaKey: 'staffId',
    stillActive: async (prisma, gymId, ids) => asSet(await prisma.gymStaff.findMany({ where: { id: { in: ids }, gymId, removedAt: { not: null } }, select: { id: true } })),
  },
  'exercise.remove': {
    metaKey: 'exerciseId',
    stillActive: async (prisma, gymId, ids) => asSet(await prisma.gymExercise.findMany({ where: { id: { in: ids }, gymId, deletedAt: { not: null } }, select: { id: true } })),
  },
  'routine.archive': {
    metaKey: 'routineId',
    stillActive: async (prisma, gymId, ids) => asSet(await prisma.gymRoutine.findMany({ where: { id: { in: ids }, gymId, archivedAt: { not: null } }, select: { id: true } })),
  },
  'question.archive': {
    metaKey: 'questionId',
    stillActive: async (prisma, gymId, ids) => asSet(await prisma.gymQuestion.findMany({ where: { id: { in: ids }, gymId, archivedAt: { not: null } }, select: { id: true } })),
  },
  'measurement.remove': {
    metaKey: 'measurementId',
    stillActive: async (prisma, gymId, ids) => asSet(await prisma.gymMeasurement.findMany({ where: { id: { in: ids }, gymId, deletedAt: { not: null } }, select: { id: true } })),
  },
};

@Injectable()
export class GymAuditService {
  private readonly logger = new Logger('GymAudit');

  constructor(private readonly prisma: PrismaService) {}

  // Fire-and-forget con red de seguridad: un fallo al guardar el historial
  // nunca debe tumbar la acción real (agregar personal, cobrar, etc.).
  async log(gymId: string, actorEmail: string, source: GymAuditSource, action: string, metadata?: Record<string, unknown>): Promise<void> {
    try {
      await this.prisma.gymAuditLog.create({
        data: { gymId, actorEmail, source, action, metadata: (metadata ?? Prisma.JsonNull) as Prisma.InputJsonValue },
      });
    } catch (e) {
      this.logger.warn(`No se pudo guardar el historial ("${action}") de ${gymId}: ${e}`);
    }
  }

  /**
   * Historial completo de un gym: hechos (GymAuditLog) + pagos de clientes
   * (GymPayment, que ya trae quién cobró y quién autorizó) + lo que le cobra
   * Recallyah al gimnasio (GymPlatformPayment). Una sola lista, más reciente primero.
   */
  async history(gymId: string, limit = 200): Promise<GymHistoryEvent[]> {
    const [facts, payments, platformPayments] = await Promise.all([
      this.prisma.gymAuditLog.findMany({ where: { gymId }, orderBy: { createdAt: 'desc' }, take: limit }),
      this.prisma.gymPayment.findMany({
        where: { gymId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: { member: { select: { fullName: true } } },
      }),
      this.prisma.gymPlatformPayment.findMany({ where: { gymId }, orderBy: { createdAt: 'desc' }, take: limit }),
    ]);

    // "Restaurar" solo tiene sentido si la cosa SIGUE eliminada/archivada hoy
    // (si ya la restauraron por otro lado, el botón no aparece). Una consulta
    // por tipo reversible que de verdad aparece en este historial.
    const idsByAction = new Map<string, string[]>();
    for (const f of facts) {
      const rk = RESTORE_KINDS[f.action];
      if (!rk) continue;
      const val = (f.metadata as Record<string, unknown> | null)?.[rk.metaKey];
      if (typeof val === 'string') idsByAction.set(f.action, [...(idsByAction.get(f.action) ?? []), val]);
    }
    const stillActiveByAction = new Map<string, Set<string>>(
      await Promise.all(
        [...idsByAction.entries()].map(async ([action, ids]): Promise<[string, Set<string>]> => [action, await RESTORE_KINDS[action].stillActive(this.prisma, gymId, ids)]),
      ),
    );

    const events: GymHistoryEvent[] = [];

    for (const f of facts) {
      const meta = (f.metadata as Record<string, unknown> | null) ?? {};
      const rk = RESTORE_KINDS[f.action];
      const val = rk ? meta[rk.metaKey] : undefined;
      const restore: GymHistoryEvent['restore'] =
        rk && typeof val === 'string' && stillActiveByAction.get(f.action)?.has(val) ? { kind: f.action, id: val } : undefined;
      events.push({
        id: f.id,
        createdAt: f.createdAt,
        source: f.source as GymAuditSource,
        actorEmail: f.actorEmail,
        action: f.action,
        summary: LABELS[f.action]?.(meta) ?? f.action,
        ...(restore && { restore }),
      });
    }

    for (const p of payments) {
      const monto = p.amount != null ? ` (₡${p.amount.toLocaleString('es-CR')})` : '';
      events.push({
        id: p.id,
        createdAt: p.createdAt,
        source: 'board',
        actorEmail: p.createdByEmail,
        action: p.undoneAt ? 'payment.undo' : 'payment.mark',
        summary: p.undoneAt
          ? `Deshizo el cobro a ${p.member.fullName}`
          : `Cobró a ${p.member.fullName}${monto}${p.authorizedByEmail && p.authorizedByEmail !== p.createdByEmail ? ` (autorizó ${p.authorizedByEmail})` : ''}`,
      });
    }

    for (const p of platformPayments) {
      events.push({
        id: p.id,
        createdAt: p.createdAt,
        source: 'admin',
        actorEmail: p.createdByEmail,
        action: 'payment.platform',
        summary: `Recallyah registró un cobro de ${p.months} ${p.months === 1 ? 'mes' : 'meses'}`,
      });
    }

    return events.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);
  }
}
