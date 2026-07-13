import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class ReportAiDto {
  // El texto que el usuario le mandó a la IA. Mismo tope que ExtractDto: es el
  // mismo contenido, solo que ahora viaja de vuelta para poder auditar el caso.
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  inputText!: string;

  // Lo que devolvió el modelo (JSON serializado por el cliente). Opcional: si el
  // reporte es sobre una respuesta vacía o un error, no hay salida que adjuntar.
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  output?: string;

  // Por qué lo reporta, en palabras del usuario. Opcional a propósito: pedir una
  // explicación obligatoria hace que nadie reporte.
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
