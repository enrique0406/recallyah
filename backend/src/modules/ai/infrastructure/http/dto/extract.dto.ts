import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { SUPPORTED_LANGUAGES } from '../../../application/item-extractor.service';

export class ExtractDto {
  @IsString()
  @MinLength(1)
  @MaxLength(500) // acota tokens de entrada (el front también limita)
  text!: string;

  // Idioma de la app del usuario (no necesariamente el del mensaje: la app
  // manda su idioma configurado, ver LanguageProvider del móvil). Se usa para
  // que "text"/"tag" salgan en ese idioma y para localizar los mensajes de
  // error — sin esto, el extractor tira todo en español sin importar la app.
  // Opcional por compatibilidad con clientes viejos: sin mandarlo cae a 'es'
  // (ver DEFAULT_LANGUAGE en item-extractor.service.ts).
  @IsOptional()
  @IsIn(SUPPORTED_LANGUAGES)
  language?: string;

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

  // "Hoy" en la zona horaria del usuario (YYYY-MM-DD), para resolver fechas de
  // eventos ("mañana", "el viernes"). Opcional: sin él se usa la del servidor.
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  today?: string;
}
