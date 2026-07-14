import { ArrayMaxSize, IsArray, IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { FREE_ITEM_LIMIT } from '../../../../../core/domain/plan-limits';

export class VerifyPurchaseDto {
  @IsIn(['google', 'apple'])
  platform!: 'google' | 'apple';

  // Google: purchaseToken. Apple: originalTransactionId (lo devuelve StoreKit 2).
  @IsString()
  @MinLength(1)
  @MaxLength(4096)
  token!: string;
}

export class SelectActiveItemsDto {
  // Los items que quedan ACTIVOS al bajar a Free; el resto se congela. El tope
  // también se valida en el servicio (acá es solo la primera barrera).
  @IsArray()
  @ArrayMaxSize(FREE_ITEM_LIMIT)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  itemIds!: string[];
}
