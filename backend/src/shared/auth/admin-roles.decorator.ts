import { SetMetadata } from '@nestjs/common';

// admin:billing implica admin:read (ver AdminGuard.rolesOf) — cualquier ruta que
// solo pida 'admin:read' también la puede usar quien tiene 'admin:billing'.
export type AdminRole = 'admin:read' | 'admin:billing';

export const ADMIN_ROLES_KEY = 'adminRoles';

// Marca una ruta como parte del backoffice admin y qué rol exige. Requiere
// AdminGuard en la misma cadena de @UseGuards (JwtAuthGuard primero, para que
// exista req.user).
export const AdminRoles = (...roles: AdminRole[]) => SetMetadata(ADMIN_ROLES_KEY, roles);
