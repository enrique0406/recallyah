import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class GrantProDto {
  // Tope de 1 año: un "Pro para siempre" por error de admin no debería ser
  // posible sin volver a pasar por acá.
  @IsInt()
  @Min(1)
  @Max(365)
  durationDays!: number;

  // Obligatorio: esto queda en el AuditLog y es lo único que explica, meses
  // después, por qué alguien tiene Pro sin haber pagado.
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}

export class RevokeProDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
