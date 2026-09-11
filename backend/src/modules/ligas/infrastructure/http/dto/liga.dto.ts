import { IsInt, IsNotEmpty, IsString, Matches, MaxLength, Min } from 'class-validator';

export class SyncRecoveredTimeDto {
  @IsInt()
  @Min(0)
  secondsDelta!: number;
}

export class CreatePrivateLeagueDto {
  // El schema de grupo no tiene `name` todavía: viaja en la respuesta
  // para la UI, no se persiste.
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  name!: string;
}

export class JoinPrivateLeagueDto {
  @IsString()
  @Matches(/^[A-Za-z0-9]{6}$/, { message: 'inviteCode debe tener 6 caracteres alfanuméricos.' })
  inviteCode!: string;
}
