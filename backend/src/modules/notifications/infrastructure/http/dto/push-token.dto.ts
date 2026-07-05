import { IsIn, IsNotEmpty, IsString } from 'class-validator';

// Alta de un token de push nativo (Expo) de un dispositivo del usuario.
export class RegisterPushTokenDto {
  @IsString()
  @IsNotEmpty()
  token!: string; // ExponentPushToken[...]

  @IsIn(['ios', 'android'])
  platform!: 'ios' | 'android';
}

// Baja de un token (al cerrar sesión en el dispositivo).
export class DeletePushTokenDto {
  @IsString()
  @IsNotEmpty()
  token!: string;
}
