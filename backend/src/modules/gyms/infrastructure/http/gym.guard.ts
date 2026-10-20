import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { GymStaffRole } from '@prisma/client';
import type { Request } from 'express';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { localNow } from '../../../../core/domain/tz';
import { resolvePermissions, type GymPermission } from '../../domain/permissions';

// Aislamiento entre gimnasios. Corre DESPUÉS de JwtAuthGuard.
//
// El cliente dice en qué gym quiere operar (header X-Gym-Id: una persona puede
// ser personal de más de un gym), pero eso es solo una ELECCIÓN: este guard
// verifica contra gym_staff que el email de la sesión sea personal activo de ese
// gym, y de ahí sale el rol. Todos los servicios filtran por el gymId que deja
// acá — nunca por uno que venga en el body o en la URL.
export interface GymContext {
  gymId: string;
  role: GymStaffRole;
  /** Lo que esta persona puede hacer (cargo + permisos que le otorgó el dueño). */
  permissions: GymPermission[];
  email: string;
  timezone: string;
  /** "Hoy" en la zona horaria del gym. */
  today: string;
  /** Días de aviso antes de vencer (configuración del gym). */
  reminderDays: number;
}

export const GYM_PERMISSION_KEY = 'gymPermission';
export const GymPerm = (perm: GymPermission) => SetMetadata(GYM_PERMISSION_KEY, perm);

type GymRequest = Request & { user?: AuthUser; gym?: GymContext };

export const CurrentGym = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): GymContext =>
    ctx.switchToHttp().getRequest<GymRequest>().gym!,
);

@Injectable()
export class GymGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<GymRequest>();
    const email = req.user?.email?.trim().toLowerCase();
    if (!email) throw new ForbiddenException('Requiere sesión');

    const raw = req.headers['x-gym-id'];
    const gymId = typeof raw === 'string' ? raw.trim() : '';
    if (!gymId) throw new BadRequestException('Falta el gimnasio (X-Gym-Id)');

    const staff = await this.prisma.gymStaff.findUnique({
      where: { gymId_email: { gymId, email } },
      select: { role: true, permissions: true, removedAt: true, gym: { select: { timezone: true, disabledAt: true, reminderDays: true } } },
    });
    // Mismo error para "no existe" y "no sos personal": no revela qué gyms existen.
    if (!staff || staff.removedAt) throw new ForbiddenException('No tenés acceso a este gimnasio');
    if (staff.gym.disabledAt) throw new ForbiddenException('Este gimnasio está suspendido');

    const perm = this.reflector.getAllAndOverride<GymPermission | undefined>(GYM_PERMISSION_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    const permissions = resolvePermissions(staff.role, staff.permissions);
    if (perm && !permissions.includes(perm)) {
      throw new ForbiddenException('Tu rol no permite esta acción');
    }

    req.gym = {
      gymId,
      role: staff.role,
      permissions,
      email,
      timezone: staff.gym.timezone,
      today: localNow(staff.gym.timezone).day,
      reminderDays: staff.gym.reminderDays,
    };
    return true;
  }
}
