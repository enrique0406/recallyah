import type { GymStaffRole } from '@prisma/client';

// Qué puede hacer cada rol del personal del gym:
//   Dueño       → todo
//   Encargado   → todo menos borrar (socios, personal)
//   Entrenador  → rutinas y medidas; ve a los socios pero no toca pagos ni datos
export type GymPermission =
  | 'members:read'
  | 'members:write'
  | 'members:delete'
  | 'payments'
  | 'routines'
  | 'measurements'
  | 'settings'
  | 'staff:write'
  | 'staff:delete';

const MATRIX: Record<GymStaffRole, ReadonlySet<GymPermission>> = {
  OWNER: new Set<GymPermission>([
    'members:read',
    'members:write',
    'members:delete',
    'payments',
    'routines',
    'measurements',
    'settings',
    'staff:write',
    'staff:delete',
  ]),
  MANAGER: new Set<GymPermission>([
    'members:read',
    'members:write',
    'payments',
    'routines',
    'measurements',
    'settings',
    'staff:write',
  ]),
  TRAINER: new Set<GymPermission>(['members:read', 'routines', 'measurements']),
};

export function can(role: GymStaffRole, perm: GymPermission): boolean {
  return MATRIX[role].has(perm);
}

export function permissionsOf(role: GymStaffRole): GymPermission[] {
  return [...MATRIX[role]];
}
