import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

// Mismos 5 códigos que el móvil (i18n/config.ts), el extractor de IA
// (item-extractor.service.ts) y el catálogo de push (notifications/push-copy.ts).
// Se duplica acá (en vez de importar de `notifications`) a propósito: es el mismo
// criterio que ya usa el módulo de IA, y evita que `auth` (bien de abajo en las
// dependencias) tenga que conocer el módulo de notificaciones solo por una lista.
export const SUPPORTED_LOCALES = ['es', 'en', 'fr', 'de', 'pt-BR'] as const;

export class RegisterDto {
  @IsEmail({}, { message: 'Correo inválido.' })
  @MaxLength(254)
  email!: string;

  // bcrypt trunca a 72 bytes; acotamos arriba para evitar abuso/DoS.
  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres.' })
  @MaxLength(72, { message: 'La contraseña es demasiado larga.' })
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;
}

export class LoginDto {
  @IsEmail({}, { message: 'Correo inválido.' })
  @MaxLength(254)
  email!: string;

  @IsString()
  @MaxLength(72)
  password!: string;
}

export class GoogleDto {
  // ID token (JWT) que devuelve Google Identity Services en el navegador.
  @IsString()
  @MaxLength(4096)
  idToken!: string;
}

export class AppleDto {
  // identityToken (JWT) que devuelve "Iniciar sesión con Apple" en el teléfono.
  @IsString()
  @MaxLength(4096)
  identityToken!: string;

  // Nombre completo: Apple solo lo entrega la primera vez que se inicia sesión.
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;
}

export class ForgotPasswordDto {
  @IsEmail({}, { message: 'Correo inválido.' })
  @MaxLength(254)
  email!: string;
}

export class ResetPasswordDto {
  // Token del enlace del correo (JWT con purpose 'pwd-reset', expira en 1h).
  @IsString()
  token!: string;

  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres.' })
  @MaxLength(72, { message: 'La contraseña es demasiado larga.' })
  password!: string;
}

export class VerifyEmailDto {
  // Token del enlace del correo (JWT con purpose 'email-verify', expira en 24h).
  @IsString()
  token!: string;
}

export class OnboardingProfileDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  categoria!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  obstaculo!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  metaTresMeses!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  momentoDia!: string;

  @IsInt()
  @Min(1)
  @Max(7)
  diasPorSemana!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  insignia!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  completadoEn!: string;

  // Ciclo actual de la barra (15 / 30 / 90 / 180 / 365 días). Opcional: perfiles
  // viejos siguen siendo 90 días desde completadoEn.
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  cicloInicio?: string;

  @IsOptional()
  @IsInt()
  @IsIn([7, 15, 30, 90, 180, 365])
  cicloDias?: 7 | 15 | 30 | 90 | 180 | 365;
}

export class UpdateProfileDto {
  // Nombre visible. Vacío o solo espacios => se borra (null). Mismo tope que el alta.
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  // Consentimiento para el asistente de IA (proveedor externo). Se acepta desde
  // el modal la primera vez, y se prende/apaga desde Ajustes → Privacidad.
  @IsOptional()
  @IsBoolean()
  aiConsent?: boolean;

  // Idioma de la app (móvil manda esto cuando el usuario lo cambia en Ajustes, o
  // al detectar el del sistema). Determina el idioma del PUSH del gecko — ver
  // notifications/domain/push-copy.ts. Cualquier valor fuera de esta lista lo
  // rechaza el validador (400), así `User.locale` nunca queda con basura.
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: string;

  // Cuestionario de onboarding. El validador NO acepta campos sueltos: hay que
  // mandar el objeto completo (forbidNonWhitelisted en el ValidationPipe).
  // `undefined` = no tocar. `null` o un array se rechazan (400): Prisma JSON
  // no acepta JS null crudo, y un array pasaría ValidateNested elemento a
  // elemento y se guardaría como perfil "completo" inválido.
  @ValidateIf((_, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => OnboardingProfileDto)
  onboardingProfile?: OnboardingProfileDto;
}

export class ChangePasswordDto {
  @IsString()
  @MaxLength(72)
  currentPassword!: string;

  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres.' })
  @MaxLength(72, { message: 'La contraseña es demasiado larga.' })
  newPassword!: string;
}
