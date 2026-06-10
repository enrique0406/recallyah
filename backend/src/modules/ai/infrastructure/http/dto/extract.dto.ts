import { IsArray, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class ExtractDto {
  @IsString()
  @MinLength(1)
  @MaxLength(500) // acota tokens de entrada (el front también limita)
  text!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  existingTags?: string[]; // tags ya existentes, para reutilizar y no duplicar
}
