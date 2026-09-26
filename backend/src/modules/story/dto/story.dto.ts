import { IsBoolean, IsEmail, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class EnterStoryDto {
  @IsEmail({}, { message: 'Correo inválido.' })
  email!: string;

  @IsBoolean()
  acceptTerms!: boolean;
}

export class StoryEventDto {
  @IsEmail({}, { message: 'Correo inválido.' })
  email!: string;

  @IsString()
  @MaxLength(64)
  type!: string;

  @IsOptional()
  @IsObject()
  payload?: Record<string, unknown>;
}
