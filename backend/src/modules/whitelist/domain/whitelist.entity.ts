// Entrada de la whitelist de la beta.
export type WhitelistStatus = 'pending' | 'invited';

export interface WhitelistEntryEntity {
  id: string;
  email: string;
  status: WhitelistStatus;
  source: string | null;
  name: string | null;
  habit: string | null;
  usesApp: string | null;
  confirmationSent: boolean;
  invitedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// Datos para anotarse (lo que llega del cliente, ya normalizado). El correo es
// obligatorio; el resto es opcional (se pide en el formulario de /whitelist).
export interface JoinWhitelistData {
  email: string;
  source?: string | null;
  name?: string | null;
  habit?: string | null;
  usesApp?: string | null;
}
