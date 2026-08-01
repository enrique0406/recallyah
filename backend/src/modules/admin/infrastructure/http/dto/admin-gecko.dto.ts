import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { GECKO_TYPES } from '../../../../../core/domain/geckos-catalog';

export class GrantGeckoDto {
  @IsIn(GECKO_TYPES)
  type!: 'princesa' | 'mago' | 'ninja';

  // Obligatorio: mismo criterio que GrantProDto, queda en el AuditLog y es lo
  // único que explica, meses después, por qué esta cuenta de prueba tiene un
  // gecko que nunca pagó ni ganó por racha.
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}

export class RevokeGeckoDto {
  @IsIn(GECKO_TYPES)
  type!: 'princesa' | 'mago' | 'ninja';

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
