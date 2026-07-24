import { IsIn, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

// Cambio gcoin → geckcoin. El cliente manda QUÉ pack y una clave de idempotencia
// propia (uuid) para que un reintento no cambie dos veces. NUNCA manda montos ni
// la moneda: eso lo resuelve el servidor desde el catálogo.
export class ConvertDto {
  @IsString()
  @MaxLength(64)
  @Matches(/^[a-z][a-z0-9.-]{1,62}$/)
  packId!: string;

  @IsUUID()
  clientKey!: string;
}

// Compra de gcoin por IAP. El cliente manda la plataforma y el recibo; el producto
// (y por ende cuánta gcoin) sale del recibo VERIFICADO, no del body.
export class BuyGcoinDto {
  @IsIn(['ios', 'android'])
  platform!: 'ios' | 'android';

  @IsString()
  @MaxLength(8192)
  receipt!: string;
}
