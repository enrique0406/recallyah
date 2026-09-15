import { IsOptional, IsString, MaxLength } from 'class-validator';

// Rewarded de la tienda. `watchId` identifica ESE visionado para no acreditar
// dos veces un reintento. El monto NO viaja: lo fija el servidor.
export class AdRewardDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  watchId?: string;
}
