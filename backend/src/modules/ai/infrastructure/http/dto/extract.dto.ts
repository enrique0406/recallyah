import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ExtractDto {
  @IsString()
  @MinLength(1)
  @MaxLength(500) // acota tokens de entrada (el front también limita)
  text!: string;

  // Los tags se inyectan CRUDOS en el prompt del sistema (ver ItemExtractorService),
  // así que su tamaño es tamaño de factura de OpenAI. Sin techo, con el body limit
  // de 100 KB un cliente podía mandar ~25.000 tokens de input por request y
  // multiplicar el costo por ~50.
  //
  // Los topes son holgados respecto del producto real: el plan Pro corta en 12
  // etiquetas (MAX_TAGS_PRO) y el nombre de un tag no llega a 30 caracteres.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  existingTags?: string[]; // tags ya existentes, para reutilizar y no duplicar
}
