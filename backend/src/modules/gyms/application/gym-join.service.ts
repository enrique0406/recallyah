import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { BillingService } from '../../billing/application/billing.service';
import { localNow } from '../../../core/domain/tz';
import { addMonths } from '../domain/membership';
import type { GymContext } from '../infrastructure/http/gym.guard';
import { GymPushService } from './gym-push.service';
import { DEFAULT_GYM_COLOR } from '../domain/gym-colors';
import { gymDuesEnabled } from '../domain/gym-features';

// QR del gimnasio desde la APP (spec Parte 1.4 + decisiones de Oscar del 15 oct):
//  · Quien escanea el QR recibe Pro (un mes, UNA vez por cuenta), como suscripción
//    'manual' con vencimiento (el barrido diario de billing lo apaga al vencer).
//  · Si su correo está en la lista de socios del gym → aprobado directo.
//  · Si NO está → queda una solicitud y el gimnasio decide en el panel (aprobar
//    lo da de alta como socio y le da el Pro; rechazar le avisa en la app).
//  · Se salta el cuestionario normal: se le pregunta el OBJETIVO y si quiere la
//    rutina del gym (se copian las rutinas asignadas). El cobro al gym es por
//    cantidad de usuarios, no depende de las rutinas.

// Color de marca por defecto si el gym no eligió uno, o si por pura mala suerte
// coincide con el de otra etiqueta que la persona ya tenía (el color es único
// por cuenta en la tabla `tags`).
const DEFAULT_GYM_TAG_COLOR = DEFAULT_GYM_COLOR;

const OBJETIVOS = ['bajar', 'musculo', 'condicion', 'fuerza', 'salud', 'constancia'] as const;
export type Objetivo = (typeof OBJETIVOS)[number];
export const isObjetivo = (s: string): s is Objetivo => (OBJETIVOS as readonly string[]).includes(s);

/** Perfil de quien entra por el gimnasio (no hace el cuestionario, spec 1.4.5). */
function gymOnboarding(objetivo: string | null) {
  return {
    categoria: 'Salud y condición física',
    obstaculo: 'Falta de constancia',
    metaTresMeses: objetivo ? `gym:${objetivo}` : 'Entrenar con constancia en el gimnasio',
    momentoDia: 'Depende del día',
    diasPorSemana: 3,
    insignia: 'Atleta Flexible',
    completadoEn: new Date().toISOString(),
  };
}

export type RequestStatus = 'pending' | 'approved' | 'rejected';

@Injectable()
export class GymJoinService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
    private readonly push: GymPushService,
  ) {}

  private async gymByToken(token: string) {
    const select = { id: true, name: true, disabledAt: true, timezone: true } as const;
    const gym =
      (await this.prisma.gym.findUnique({ where: { qrToken: token }, select })) ??
      (await this.prisma.gym.findFirst({ where: { branches: { some: { qrToken: token } } }, select }));
    if (!gym || gym.disabledAt) throw new NotFoundException({ code: 'gym-not-found', message: 'Ese código no es válido.' });
    return gym;
  }

  private async activeMember(gymId: string, email: string, today: string) {
    const m = await this.prisma.gymMember.findFirst({
      where: { gymId, email: email.trim().toLowerCase(), deletedAt: null },
      select: { id: true, leaveDate: true },
    });
    if (!m || (m.leaveDate && m.leaveDate < today)) return null;
    return m;
  }

  /** Vista previa para la pantalla del QR: nombre del gym y si ya canjeó. */
  async preview(userId: string, token: string) {
    const gym = await this.gymByToken(token);
    const ya = await this.prisma.gymProRedemption.findUnique({ where: { userId }, select: { id: true } });
    return { gym: { name: gym.name }, canjeado: !!ya };
  }

  /**
   * Respondió las preguntas del gimnasio. Socio → Pro ya; no socio → solicitud
   * pendiente para el panel. Devuelve `estado`.
   */
  async redeem(userId: string, token: string, rutinas: boolean, objetivo: string | null) {
    const gym = await this.gymByToken(token);
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true } });
    if (!user) throw new NotFoundException();
    if (await this.prisma.gymProRedemption.findUnique({ where: { userId }, select: { id: true } })) {
      throw new ConflictException({ code: 'already-redeemed', message: 'Este plan Pro ya fue canjeado con su cuenta.' });
    }
    const today = localNow(gym.timezone).day;
    const member = await this.activeMember(gym.id, user.email, today);
    if (member) {
      const r = await this.grant(userId, gym.id, member.id, rutinas, objetivo, today);
      return { estado: 'aprobado' as const, gym: gym.name, ...r };
    }

    // No está en la lista: se le pregunta al gimnasio. Si ya lo había rechazado,
    // no se vuelve a molestar al gym con la misma persona.
    const prev = await this.prisma.gymJoinRequest.findUnique({ where: { gymId_userId: { gymId: gym.id, userId } } });
    if (prev?.status === 'rejected') return { estado: 'rechazado' as const, gym: gym.name };
    await this.prisma.gymJoinRequest.upsert({
      where: { gymId_userId: { gymId: gym.id, userId } },
      create: { gymId: gym.id, userId, email: user.email, name: user.name, objetivo, rutinas },
      update: { objetivo, rutinas },
    });
    // Mientras espera, ya no se le muestra el cuestionario normal.
    await this.setGymProfile(userId, objetivo);
    return { estado: 'pendiente' as const, gym: gym.name };
  }

  private async setGymProfile(userId: string, objetivo: string | null) {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { onboardingProfile: true } });
    if (u?.onboardingProfile) return;
    await this.prisma.user.update({
      where: { id: userId },
      data: { onboardingProfile: gymOnboarding(objetivo) as Prisma.InputJsonValue },
    });
  }

  /** Da el Pro (una vez por cuenta) y, si quiso, copia las rutinas del gym. */
  private async grant(userId: string, gymId: string, memberId: string, rutinas: boolean, objetivo: string | null, today: string) {
    const expiresAt = new Date(`${addMonths(today, 1)}T23:59:59Z`);
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.gymProRedemption.create({ data: { userId, gymId, memberId, usedRoutines: rutinas, expiresAt } });
        await tx.subscription.create({
          data: {
            userId,
            platform: 'gym',
            source: 'manual',
            productId: 'gym-pro-1m',
            transactionId: `gym:${userId}`,
            purchaseToken: `gym:${gymId}`,
            status: 'canceled', // no se renueva: vale hasta expiresAt
            expiresAt,
            autoRenewing: false,
          },
        });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException({ code: 'already-redeemed', message: 'Este plan Pro ya fue canjeado con su cuenta.' });
      }
      throw e;
    }
    await this.setGymProfile(userId, objetivo);
    await this.billing.refreshUserPlan(userId);
    const rutinasCreadas = rutinas ? await this.copyRoutines(userId, gymId, memberId) : 0;
    return { vence: addMonths(today, 1), rutinasCreadas };
  }

  // ── App: resultado de una solicitud ─────────────────────────────────────

  /** La app pregunta al entrar si el gym ya decidió (y no se lo mostró). */
  async status(userId: string) {
    const r = await this.prisma.gymJoinRequest.findFirst({
      where: { userId, status: { in: ['approved', 'rejected'] }, seenAt: null },
      orderBy: { decidedAt: 'desc' },
    });
    if (!r) return { resultado: null };
    const gym = await this.prisma.gym.findUnique({ where: { id: r.gymId }, select: { name: true } });
    const red = await this.prisma.gymProRedemption.findUnique({ where: { userId }, select: { expiresAt: true } });
    return {
      resultado: {
        id: r.id,
        estado: r.status === 'approved' ? ('aprobado' as const) : ('rechazado' as const),
        gym: gym?.name ?? '',
        vence: red ? red.expiresAt.toISOString().slice(0, 10) : null,
      },
    };
  }

  async markSeen(userId: string, id: string) {
    await this.prisma.gymJoinRequest.updateMany({ where: { id, userId }, data: { seenAt: new Date() } });
  }

  /**
   * Membresía de gimnasio del usuario, para mostrarla en Ajustes de la app:
   * de qué gimnasio es y hasta cuándo está pagada su mensualidad (`dueDate`).
   * `null` si la cuenta no está vinculada a ningún gimnasio.
   */
  async membership(userId: string) {
    if (!gymDuesEnabled()) return { membership: null }; // mensualidad desactivada (ver gym-features)
    const red = await this.prisma.gymProRedemption.findUnique({
      where: { userId },
      select: { gymId: true, memberId: true },
    });
    if (!red) return { membership: null };
    const [gym, member] = await Promise.all([
      this.prisma.gym.findUnique({ where: { id: red.gymId }, select: { name: true, disabledAt: true } }),
      this.prisma.gymMember.findUnique({ where: { id: red.memberId }, select: { dueDate: true } }),
    ]);
    if (!gym || gym.disabledAt || !member) return { membership: null };
    return { membership: { gym: gym.name, dueDate: member.dueDate } };
  }

  // ── Panel: solicitudes ─────────────────────────────────────────────────

  /** Solicitudes del gym por estado (pendientes, aprobadas, rechazadas). */
  listRequests(gym: GymContext, status: RequestStatus = 'pending') {
    return this.prisma.gymJoinRequest.findMany({
      where: { gymId: gym.gymId, status },
      orderBy: status === 'pending' ? { createdAt: 'asc' } : { decidedAt: 'desc' },
      select: { id: true, email: true, name: true, objetivo: true, rutinas: true, status: true, createdAt: true, decidedAt: true },
    });
  }

  /**
   * Socios activos que en la app dijeron "sí quiero las rutinas del gimnasio" y
   * todavía no tienen una rutina asignada en el panel. Al asignarla se les copia
   * a la app (ver GymRoutinesService.assign → syncToApp).
   */
  async routinesPending(gym: GymContext) {
    const reds = await this.prisma.gymProRedemption.findMany({
      where: { gymId: gym.gymId, usedRoutines: true },
      orderBy: { createdAt: 'asc' },
      select: { id: true, memberId: true, createdAt: true },
    });
    if (reds.length === 0) return [];
    const memberIds = reds.map((r) => r.memberId);
    const [members, assigned] = await Promise.all([
      this.prisma.gymMember.findMany({
        where: { id: { in: memberIds }, gymId: gym.gymId, deletedAt: null },
        select: { id: true, fullName: true, email: true },
      }),
      this.prisma.gymRoutineAssignment.findMany({
        where: { gymId: gym.gymId, memberId: { in: memberIds }, endedAt: null },
        select: { memberId: true },
      }),
    ]);
    const byId = new Map(members.map((m) => [m.id, m]));
    const withRoutine = new Set(assigned.map((a) => a.memberId));
    return reds
      .filter((r) => byId.has(r.memberId) && !withRoutine.has(r.memberId))
      .map((r) => ({ memberId: r.memberId, fullName: byId.get(r.memberId)!.fullName, email: byId.get(r.memberId)!.email, since: r.createdAt }));
  }

  /** Contadores para las pestañas del panel. */
  async summary(gym: GymContext) {
    const [grouped, routines] = await Promise.all([
      this.prisma.gymJoinRequest.groupBy({ by: ['status'], where: { gymId: gym.gymId }, _count: { _all: true } }),
      this.routinesPending(gym),
    ]);
    const n = (st: string) => grouped.find((g) => g.status === st)?._count._all ?? 0;
    return { pending: n('pending'), approved: n('approved'), rejected: n('rejected'), routines: routines.length };
  }

  /** Si la persona ya tiene la app con Pro del gym y pidió rutinas, le llega la que se le acaba de asignar. */
  async syncToApp(gymId: string, memberIds: string[], assignmentIds?: string[]) {
    const members = await this.prisma.gymMember.findMany({ where: { id: { in: memberIds }, gymId }, select: { id: true } });
    const notify: string[] = [];
    for (const m of members) {
      const red = await this.prisma.gymProRedemption.findFirst({ where: { gymId, memberId: m.id, usedRoutines: true }, select: { userId: true } });
      if (!red) continue;
      const n = await this.copyRoutines(red.userId, gymId, m.id, assignmentIds);
      if (n > 0) notify.push(red.userId);
    }
    if (notify.length > 0) {
      const gym = await this.prisma.gym.findUnique({ where: { id: gymId }, select: { name: true } });
      await this.push
        .sendToUsers(notify, {
          title: gym?.name ?? 'Tu gimnasio',
          body: 'Te asignaron una rutina nueva. Tocá para verla.',
          data: { type: 'gym-routine' },
        })
        .catch(() => undefined);
    }
  }

  /** Aprobar: alta como socio (mensualidad desde hoy) y Pro. */
  /**
   * `memberId`: en vez de crear un cliente nuevo (o buscarlo por el correo con
   * el que escaneó), vincula la solicitud a un cliente YA cargado — para
   * cuando alguien escanea con un correo distinto al que el gym tiene
   * anotado. El correo de ESE cliente pasa a ser el de la app: un cliente,
   * un solo correo (si no, "usa la app" y futuros escaneos dejarían de
   * cruzar bien contra el correo real).
   */
  async approve(gym: GymContext, id: string, memberId?: string) {
    const req = await this.prisma.gymJoinRequest.findFirst({ where: { id, gymId: gym.gymId, status: { in: ['pending', 'rejected'] } } });
    if (!req) throw new NotFoundException({ code: 'not-found', message: 'La solicitud ya no está disponible.' });
    const g = await this.prisma.gym.findUniqueOrThrow({ where: { id: gym.gymId }, select: { timezone: true } });
    const today = localNow(g.timezone).day;
    const email = req.email.trim().toLowerCase();

    let member: { id: string } | null = null;
    if (memberId) {
      const existing = await this.prisma.gymMember.findFirst({ where: { id: memberId, gymId: gym.gymId, deletedAt: null }, select: { id: true } });
      if (!existing) throw new NotFoundException({ code: 'member-not-found', message: 'Ese cliente no existe.' });
      try {
        await this.prisma.gymMember.update({ where: { id: existing.id }, data: { email } });
      } catch (e) {
        if (isUniqueViolation(e)) throw new ConflictException('Ya hay un cliente con ese correo en este gimnasio');
        throw e;
      }
      member = existing;
    } else {
      member = await this.prisma.gymMember.findFirst({ where: { gymId: gym.gymId, email, deletedAt: null }, select: { id: true } });
      if (!member) {
        member = await this.prisma.gymMember.create({
          data: { gymId: gym.gymId, fullName: req.name?.trim() || email, email, startDate: today, dueDate: addMonths(today, 1) },
          select: { id: true },
        });
      }
    }

    await this.prisma.gymJoinRequest.update({ where: { id }, data: { status: 'approved', decidedAt: new Date(), seenAt: null } });
    const ya = await this.prisma.gymProRedemption.findUnique({ where: { userId: req.userId }, select: { id: true } });
    if (!ya) await this.grant(req.userId, gym.gymId, member.id, req.rutinas, req.objetivo, today);
    return { ok: true };
  }

  async reject(gym: GymContext, id: string) {
    const n = await this.prisma.gymJoinRequest.updateMany({
      where: { id, gymId: gym.gymId, status: 'pending' },
      data: { status: 'rejected', decidedAt: new Date() },
    });
    if (n.count === 0) throw new NotFoundException({ code: 'not-found', message: 'La solicitud ya no está pendiente.' });
    return { ok: true };
  }

  /**
   * Etiqueta "gym" para las rutinas copiadas, coloreada con la marca del
   * gimnasio: una por cuenta (se reutiliza en cada sincronización posterior).
   * Se crea directo (sin pasar por CreateTagUseCase): el candado de colores
   * comprados es para lo que la persona elige, no para lo que regala el gym.
   */
  private async ensureGymTag(userId: string, gymId: string): Promise<string> {
    const existing = await this.prisma.tag.findUnique({ where: { userId_name: { userId, name: 'gym' } }, select: { id: true } });
    if (existing) return existing.id;
    const gym = await this.prisma.gym.findUnique({ where: { id: gymId }, select: { color: true } });
    const color = gym?.color ?? DEFAULT_GYM_TAG_COLOR;
    try {
      const tag = await this.prisma.tag.create({ data: { userId, name: 'gym', color } });
      return tag.id;
    } catch (e) {
      // Ya tiene otra etiqueta con ese mismo color (único por cuenta): cae al color por defecto.
      if (isUniqueViolation(e)) {
        const tag = await this.prisma.tag.create({ data: { userId, name: 'gym', color: DEFAULT_GYM_TAG_COLOR } });
        return tag.id;
      }
      throw e;
    }
  }

  /**
   * El gimnasio ajustó la rutina de esta persona: sus carpetas en la app se rehacen con la versión
   * nueva. Las viejas se ocultan (no se borran: su historial, puntos y racha se conservan).
   */
  async resyncAssignment(gymId: string, assignmentId: string): Promise<void> {
    const a = await this.prisma.gymRoutineAssignment.findFirst({ where: { id: assignmentId, gymId, endedAt: null }, select: { id: true, memberId: true } });
    if (!a) return;
    const red = await this.prisma.gymProRedemption.findFirst({ where: { gymId, memberId: a.memberId, usedRoutines: true }, select: { userId: true } });
    if (!red) return;
    await this.prisma.item.updateMany({ where: { userId: red.userId, gymAssignmentId: a.id, deletedAt: null }, data: { deletedAt: new Date() } });
    const n = await this.copyRoutines(red.userId, gymId, a.memberId, [a.id]);
    if (n > 0) {
      const gym = await this.prisma.gym.findUnique({ where: { id: gymId }, select: { name: true } });
      await this.push
        .sendToUsers([red.userId], { title: gym?.name ?? 'Tu gimnasio', body: 'Ajustaron tu rutina. Tocá para verla.', data: { type: 'gym-routine' } })
        .catch(() => undefined);
    }
  }

  /** El gimnasio le quitó estas rutinas a la persona: sus carpetas dejan de verse en la app (el historial se conserva). */
  async removeFromApp(assignmentIds: string[]): Promise<void> {
    if (assignmentIds.length === 0) return;
    await this.prisma.item.updateMany({ where: { gymAssignmentId: { in: assignmentIds }, deletedAt: null }, data: { deletedAt: new Date() } });
  }

  /** Copia las rutinas asignadas (activas) como rutinas propias + mini hábitos, con la etiqueta "gym". */
  async copyRoutines(userId: string, gymId: string, memberId: string, onlyAssignmentIds?: string[]): Promise<number> {
    const asignadas = await this.prisma.gymRoutineAssignment.findMany({
      where: { memberId, endedAt: null, ...(onlyAssignmentIds && { id: { in: onlyAssignmentIds } }) },
      include: {
        routine: {
          include: {
            blocks: {
              orderBy: { order: 'asc' },
              include: { exercises: { orderBy: { order: 'asc' }, include: { exercise: { select: { name: true, mediaUrl: true, youtubeUrl: true } } } } },
            },
          },
        },
      },
    });
    if (asignadas.length === 0) return 0;
    const tagId = await this.ensureGymTag(userId, gymId);
    const last = await this.prisma.item.findFirst({ where: { userId }, orderBy: { order: 'desc' }, select: { order: true } });
    let order = (last?.order ?? 0) + 1;
    const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    for (const a of asignadas) {
      const r = a.routine;
      if (r.archivedAt) continue;
      const parse = (v: string | null) => (v ? v.split(',').map(Number).filter((n) => n >= 0 && n <= 6) : []);
      const perDay = r.blocks.some((b) => parse(b.days).length > 0);
      // Con días elegidos: un entrenamiento por día de la rutina, cada uno en sus días de la semana.
      // Sin días (rutinas anteriores): todo junto, todos los días, como antes.
      const groups = perDay
        ? r.blocks.filter((b) => b.exercises.length > 0).map((b) => ({ days: parse(b.days), name: b.name, blocks: [b] }))
        : [{ days: [0, 1, 2, 3, 4, 5, 6], name: '', blocks: r.blocks }];
      for (const g of groups) {
        await this.prisma.$transaction(async (tx) => {
          // El asistente de rutinas nombra cada bloque con su día ("Lunes"): eso NO es un nombre que
          // le puso el entrenador, es solo el día. Si lo usáramos de título, todas las carpetas de
          // todas las rutinas se llamarían "Lunes", "Martes"…, sin saber de cuál rutina son.
          const nameIsDay = !!g.name && DAY_NAMES.includes(g.name.trim().toLowerCase());
          const trainerName = g.name && !nameIsDay ? g.name : '';
          const label = trainerName || (nameIsDay ? g.name.trim() : g.days.length ? g.days.map((d) => DAY_NAMES[d]).join(', ') : '');
          // Título de la carpeta: el nombre que le puso el entrenador (ej.: "Brazo"); si no, la rutina con su día.
          const text = trainerName || (groups.length > 1 && label ? `${r.name} · ${label}` : r.name);
          const item = await tx.item.create({
            data: { userId, text: text.slice(0, 120), isHabit: false, order: order++, days: g.days.length ? g.days : [0, 1, 2, 3, 4, 5, 6], gymAssignmentId: a.id },
          });
          await tx.itemTag.create({ data: { itemId: item.id, tagId } });
          let n = 0;
          for (const b of g.blocks) {
            for (const ex of b.exercises) {
              await tx.routineStep.create({
                data: {
                  userId,
                  itemId: item.id,
                  text: ex.exercise.name.slice(0, 200),
                  order: n++,
                  sets: ex.sets,
                  reps: ex.reps,
                  restSec: ex.restSec,
                  note: ex.note?.slice(0, 300) ?? null,
                  mediaUrl: ex.exercise.mediaUrl?.slice(0, 1024) ?? null,
                  youtubeUrl: ex.exercise.youtubeUrl?.slice(0, 1024) ?? null,
                },
              });
            }
          }
        });
      }
    }
    return asignadas.length;
  }
}

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}
