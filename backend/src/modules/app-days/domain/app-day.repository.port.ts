export interface AppDayRepository {
  // Registra el día de conexión (idempotente por (userId, day)).
  touch(userId: string, day: string): Promise<void>;
  findAllByUser(userId: string): Promise<string[]>;
}

export const APP_DAY_REPOSITORY = Symbol('APP_DAY_REPOSITORY');
