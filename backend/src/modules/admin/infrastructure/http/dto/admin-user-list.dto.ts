import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export const USER_SORTS = ['joined', 'lastActive', 'streak', 'email'] as const;
export const USER_PLANS = ['free', 'pro', 'pro_paid', 'pro_granted'] as const;

export class UserListQueryDto {
  // Búsqueda parcial: por email o nombre (cada palabra tiene que aparecer).
  // Si es un UUID, matchea el id exacto.
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsIn(USER_PLANS)
  plan?: (typeof USER_PLANS)[number];

  @IsOptional()
  @IsIn(USER_SORTS)
  sort?: (typeof USER_SORTS)[number];

  @IsOptional()
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc';

  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
