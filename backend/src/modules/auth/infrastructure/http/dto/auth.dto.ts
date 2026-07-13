import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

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
  idToken!: string;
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
