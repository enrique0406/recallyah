import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class CreateNoteDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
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
  body?: string;

  @IsOptional()
  @IsString()
  tag?: string | null;

  @IsOptional()
  @IsBoolean()
  pinned?: boolean;
}
