import { IsInt, IsOptional, IsString, Matches, Max, Min, ValidateIf } from 'class-validator';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export class SetCompletionDto {
  @IsString()
  itemId!: string;

  @IsOptional()
  @Matches(DAY_RE, { message: 'day debe ser YYYY-MM-DD' })
  day?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  count?: number;

  // ISO-8601, o null para cancelar el cronómetro sin tocar el count.
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  timerEndsAt?: string | null;
}
