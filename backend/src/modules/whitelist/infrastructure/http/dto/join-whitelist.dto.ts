import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class JoinWhitelistDto {
  @IsEmail({}, { message: 'Ingresá un correo válido.' })
  @MaxLength(254)
  email!: string;

  // De dónde se anotó (opcional). Por defecto "landing" en el caso de uso.
  @IsOptional()
  @IsString()
  @MaxLength(40)
  source?: string;
}
