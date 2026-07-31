import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ADMIN_ROLES_KEY, type AdminRole } from './admin-roles.decorator';
import type { AuthUser } from './jwt-auth.guard';

// Autorización del backoffice admin. Corre DESPUÉS de JwtAuthGuard (que ya puso
// req.user con el email del token) y decide si ESE usuario tiene alguno de los
// roles que pide la ruta (@AdminRoles).
//
// Los roles se asignan por email en variables de entorno (ADMIN_READ_EMAILS /
// ADMIN_BILLING_EMAILS), no en una tabla: en producción no hay acceso directo a
// la DB (todo pasa por la API), así que un mecanismo que dependiera de escribir
// un rol en la base sería un problema del huevo y la gallina. Editar el .env del
// VPS y reiniciar el proceso, en cambio, siempre es posible.
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
  ) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<AdminRole[] | undefined>(ADMIN_ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const email = req.user?.email;
    if (!email) throw new ForbiddenException('Requiere sesión de admin');

    const roles = this.rolesOf(email);
    const autorizado = required.some((r) => roles.has(r));
    if (!autorizado) {
      throw new ForbiddenException('Tu cuenta no tiene permiso para esta acción de admin');
    }
    return true;
  }

  private rolesOf(email: string): Set<AdminRole> {
    const roles = new Set<AdminRole>();
    const normalizado = email.trim().toLowerCase();

    // admin:billing puede todo lo que puede admin:read (no hace falta listar el
    // mismo email en las dos variables).
    if (this.listaContiene('ADMIN_BILLING_EMAILS', normalizado)) {
      roles.add('admin:billing');
      roles.add('admin:read');
    }
    if (this.listaContiene('ADMIN_READ_EMAILS', normalizado)) {
      roles.add('admin:read');
    }
    return roles;
  }

  private listaContiene(envVar: string, email: string): boolean {
    const raw = this.config.get<string>(envVar) ?? '';
    return raw
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
      .includes(email);
  }
}
