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

  // Campos opcionales del formulario de /whitelist. Se guardan tal cual y, a
  // futuro, se sincronizan como atributos del contacto en Brevo.
  @IsOptional()
  @IsString()
  @MaxLength(60)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  habit?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  usesApp?: string;
}
