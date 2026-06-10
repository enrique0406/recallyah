import type { JoinWhitelistData, WhitelistEntryEntity } from './whitelist.entity';

export interface WhitelistRepository {
  findByEmail(email: string): Promise<WhitelistEntryEntity | null>;
  create(data: JoinWhitelistData): Promise<WhitelistEntryEntity>;
  // Marca que el correo de confirmación se envió (best-effort).
  markConfirmationSent(id: string): Promise<void>;
  count(): Promise<number>;
}

export const WHITELIST_REPOSITORY = Symbol('WHITELIST_REPOSITORY');
