import { IsString, Matches, MaxLength } from 'class-validator';

// SKU del catálogo: minúsculas, puntos y guiones ("palette.confeti"). El regex
// acota la superficie antes de que el string llegue a la consulta; que el sku
// EXISTA lo valida el catálogo en el caso de uso, que es quien tiene la lista.
const SKU_RE = /^[a-z][a-z0-9.-]{1,62}$/;

export class BuyDto {
  @IsString()
  @MaxLength(64)
  @Matches(SKU_RE, { message: 'sku inválido' })
  sku!: string;
}
