import { IsArray, IsOptional, IsNumber } from 'class-validator';

export class ChatDto {
  @IsArray()
  messages!: unknown[];

  @IsOptional()
  @IsArray()
  tools?: unknown[];

  @IsOptional()
  tool_choice?: unknown;

  @IsOptional()
  @IsNumber()
  temperature?: number;
}
