import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { GECKO_TYPES } from '../../../../../core/domain/geckos-catalog';

export class SetPetPhaseDto {
  // Qué personaje queda como el gecko ACTIVO (pet_states.tipo). Opcional: si
  // no se manda, se conserva el que ya tenía (o se sortea uno si nunca nació).
  @IsOptional()
  @IsIn(GECKO_TYPES)
  tipo?: 'princesa' | 'mago' | 'ninja';

  @IsIn([1, 2, 3])
  fase!: 1 | 2 | 3;

  // Obligatorio: mismo criterio que GrantProDto/GrantGeckoDto, queda en el
  // AuditLog y es lo único que explica por qué esta cuenta saltó de fase sin
  // completar hábitos de verdad.
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}
