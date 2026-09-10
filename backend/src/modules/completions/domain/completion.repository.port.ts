import type { CompletionEntity, ToggleResult } from './completion.entity';

export interface CompletionRepository {
  // Idempotente: si existe (item, día) lo borra; si no, lo crea (count=1).
  toggle(userId: string, itemId: string, day: string): Promise<ToggleResult>;
  // Fija las veces hechas ese día (hábitos con varias/día). count<=0 borra la fila
  // salvo que haya un cronómetro en curso (count 0 + timer = repetición empezada).
  // `timerEndsAt` undefined = no tocar el cronómetro; Date = iniciar; null = cancelar.
  setCount(
    userId: string,
    itemId: string,
    day: string,
    count: number,
    timerEndsAt?: Date | null,
  ): Promise<ToggleResult>;
  // Cierra cronómetros vencidos: suma 1 al count (tope = veces/día) y limpia timerEndsAt.
  // Devuelve cuántas filas tocó. GET /data lo llama para no depender de que el cliente reabra.
  finalizeExpiredTimers(userId: string): Promise<number>;
  // Historial COMPLETO. Lo necesita el motor de notificaciones: la racha se deriva
  // de las completions y el hito más largo es de 365 días.
  findAllByUser(userId: string): Promise<CompletionEntity[]>;
  // Historial acotado desde `sinceDay` ("YYYY-MM-DD", inclusive). Para el snapshot.
  findRecentByUser(userId: string, sinceDay: string): Promise<CompletionEntity[]>;
  findByItem(userId: string, itemId: string): Promise<CompletionEntity[]>;
}

export const COMPLETION_REPOSITORY = Symbol('COMPLETION_REPOSITORY');
