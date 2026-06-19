// Dónde persistir el JWT de sesión. El core del cliente es agnóstico del
// almacenamiento: la app mobile inyecta una implementación sobre
// expo-secure-store (NUNCA AsyncStorage para credenciales); la web (cookie
// httpOnly) no necesita guardar nada y puede usar la de memoria.
export interface TokenStorage {
  get(): Promise<string | null>;
  set(token: string): Promise<void>;
  clear(): Promise<void>;
}

// Fallback sin persistencia (tests / modo cookie, donde el token no se guarda).
export function createMemoryTokenStorage(): TokenStorage {
  let value: string | null = null;
  return {
    get: async () => value,
    set: async (token) => {
      value = token;
    },
    clear: async () => {
      value = null;
    },
  };
}
