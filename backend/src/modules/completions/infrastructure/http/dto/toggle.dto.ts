import { IsOptional, IsString, Matches } from 'class-validator';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export class ToggleCompletionDto {
  @IsString()
  itemId!: string;

  // Día en hora local del cliente. Si falta, el server usa su fecha local.
  @IsOptional()
  @Matches(DAY_RE, { message: 'day debe ser YYYY-MM-DD' })
  day?: string;
}
