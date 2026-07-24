import { IsIn } from 'class-validator';

// El cliente solo elige QUÉ gecko y con QUÉ moneda. El precio lo pone el catálogo
// del servidor (`geckos-catalog.ts`), nunca el body.
export class BuyGeckoDto {
  @IsIn(['princesa', 'mago', 'ninja'])
  type!: 'princesa' | 'mago' | 'ninja';

  @IsIn(['geckcoin', 'gcoin'])
  currency!: 'geckcoin' | 'gcoin';
}
