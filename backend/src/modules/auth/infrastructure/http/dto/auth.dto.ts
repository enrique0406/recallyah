import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail({}, { message: 'Correo inválido.' })
  email!: string;

  @IsString()
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres.' })
  password!: string;

  @IsOptional()
  @IsString()
  name?: string;
}

export class LoginDto {
  @IsEmail({}, { message: 'Correo inválido.' })
  email!: string;

  @IsString()
  password!: string;
}

export class GoogleDto {
  // ID token (JWT) que devuelve Google Identity Services en el navegador.
  @IsString()
  idToken!: string;
}
