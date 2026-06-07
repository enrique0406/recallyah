import { IsIn, IsOptional } from 'class-validator';

export class HatchDto {
  @IsOptional()
  @IsIn(['f', 'm'])
  gender?: 'f' | 'm';
}
