import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

// Color: hex de 6 dígitos (#rrggbb). No validamos que sea EXACTO de la paleta
// acá; la unicidad de color + el tope de 5 acotan el invariante.
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export class CreateTagDto {
  // El cliente (local-first) genera el id; el server lo respeta.
  @IsOptional()
  @IsString()
  @MaxLength(64)
  id?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  name!: string;

  @IsString()
  @Matches(HEX_RE, { message: 'color debe ser un hex #rrggbb' })
  color!: string;
}

export class UpdateTagColorDto {
  @IsString()
  @Matches(HEX_RE, { message: 'color debe ser un hex #rrggbb' })
  color!: string;
}

// Skin equipado: id del catálogo de skins (ej. "medalla"), o null = des-equipar.
export class UpdateTagSkinDto {
  @IsOptional() // null/undefined = des-equipar
  @IsString()
  @MaxLength(40)
  skinId?: string | null;
}
