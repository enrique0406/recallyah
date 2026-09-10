import { IsInt, IsOptional, IsString, Matches, Max, Min, ValidateIf } from 'class-validator';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// Fija cuántas veces se hizo un hábito un día (hábitos con varias veces/día).
// `timerEndsAt` lo manda el móvil al iniciar/cancelar el cronómetro; la web no lo
// envía y el contador sigue igual que antes.
export class SetCompletionCountDto {
  @IsString()
  itemId!: string;

  @IsOptional()
  @Matches(DAY_RE, { message: 'day debe ser YYYY-MM-DD' })
  day?: string;

  @IsInt()
  @Min(0) // 0 = borra la marca del día (salvo que haya cronómetro en curso)
  @Max(99)
  count!: number;

  // ISO-8601, o null para cancelar el cronómetro sin tocar el count.
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  timerEndsAt?: string | null;
}
