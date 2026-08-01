import { IsIn, IsInt, IsString, Max, MaxLength, Min, MinLength, NotEquals } from 'class-validator';

export class AdjustCoinsDto {
  @IsIn(['geckcoin', 'gcoin'])
  currency!: 'geckcoin' | 'gcoin';

  // Con signo: positivo recarga, negativo descuenta (útil para probar "sin
  // saldo"). Nunca 0 — no habría movimiento que auditar. Tope generoso pero
  // no infinito: un typo de más ceros no debería poder crear un saldo absurdo
  // sin volver a pasar por acá.
  @IsInt()
  @NotEquals(0)
  @Min(-100000)
  @Max(100000)
  delta!: number;

  // Obligatorio: mismo criterio que el resto de acciones del backoffice, queda
  // en el AuditLog y en el meta del propio movimiento del libro mayor.
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}
