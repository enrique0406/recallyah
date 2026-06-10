import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateNoteDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  @MaxLength(50000)
  body!: string;

  @IsOptional()
  @IsString()
  tag?: string | null;

  @IsOptional()
  @IsBoolean()
  pinned?: boolean;

  @IsOptional()
  @IsString()
  createdAt?: string;

  @IsOptional()
  @IsString()
  updatedAt?: string;
}

export class UpdateNoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  body?: string;

  @IsOptional()
  @IsString()
  tag?: string | null;

  @IsOptional()
  @IsBoolean()
  pinned?: boolean;
}
