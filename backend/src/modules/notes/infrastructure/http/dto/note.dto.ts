import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateNoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  id?: string;

  @IsString()
  @MaxLength(50000)
  body!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  tag?: string | null;

  @IsOptional()
  @IsBoolean()
  pinned?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  createdAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  updatedAt?: string;
}

export class UpdateNoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  body?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  tag?: string | null;

  @IsOptional()
  @IsBoolean()
  pinned?: boolean;
}
