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
  | 'gym:edit'
  | 'plans:write'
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
    'gym:edit',
    'plans:write',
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
    'plans:write',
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

/** Lo que el dueño puede otorgar una por una. "Ver clientes" siempre va incluido; borrar personal es solo del dueño. */
export const DELEGABLE: GymPermission[] = [
  'members:write',
  'members:delete',
  'payments',
  'routines',
  'measurements',
  'plans:write',
  'gym:edit',
  'staff:write',
];

/** Permisos reales de una persona: los que el dueño marcó, o los de su cargo si no marcó nada. */
export function resolvePermissions(role: GymStaffRole, custom?: unknown): GymPermission[] {
  if (role === 'OWNER' || !Array.isArray(custom)) return permissionsOf(role);
  const picked = new Set<GymPermission>(['members:read', ...DELEGABLE.filter((p) => custom.includes(p))]);
  // "Configuración" (y la página de sedes) se abre con cualquiera de estos tres.
  if (picked.has('gym:edit') || picked.has('staff:write') || picked.has('plans:write')) picked.add('settings');
  return [...picked];
}
