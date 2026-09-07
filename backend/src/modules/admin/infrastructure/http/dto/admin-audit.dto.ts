import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

// Acciones que hoy escribe el backoffice (ver los 4 servicios admin). Se usa
// para validar el filtro; no es una fuente de verdad nueva, solo el catálogo de
// lo que ya existe en audit_logs.action.
export const AUDIT_ACTIONS = [
  'pro.grant',
  'pro.revoke',
  'gecko.grant',
  'gecko.revoke',
  'pet.set-phase',
  'coins.adjust',
] as const;

export class AuditLogQueryDto {
  // Filtra por la cuenta afectada (lo usa el tab Audit Log de la ficha).
  @IsOptional()
  @IsString()
  targetUserId?: string;

  // Filtra por el admin que ejecutó la acción.
  @IsOptional()
  @IsString()
  adminId?: string;

  @IsOptional()
  @IsIn(AUDIT_ACTIONS)
  action?: (typeof AUDIT_ACTIONS)[number];

  // Paginación por offset — el volumen de audit_logs es bajo (solo acciones de
  // admin), no hace falta keyset.
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  offset?: number;
}
