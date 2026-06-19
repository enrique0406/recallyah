import * as SecureStore from "expo-secure-store";
import type { TokenStorage } from "@recallyah/api-client";

// Almacenamiento seguro del JWT en el llavero del dispositivo (Keychain iOS /
// Keystore Android) vía expo-secure-store. NUNCA AsyncStorage para credenciales.
// La clave solo admite [A-Za-z0-9._-] (por eso punto/guion, no `:`).
const TOKEN_KEY = "recallyah.auth-token";

export const secureStoreTokenStorage: TokenStorage = {
  get() {
    return SecureStore.getItemAsync(TOKEN_KEY);
  },
  async set(token) {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  },
  async clear() {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};
