import { create } from "zustand";
import * as SecureStore from "expo-secure-store";

// Enlace de amigo abierto ANTES de iniciar sesión: se recuerda el código y se
// acepta apenas entre (mismo patrón que el QR del gimnasio, pendingGym.ts).
const KEY = "recallyah.amigo-pendiente";

export const usePendingFriend = create<{ code: string | null }>(() => ({ code: null }));

export function setPendingFriend(code: string | null): void {
  usePendingFriend.setState({ code });
  void (code ? SecureStore.setItemAsync(KEY, code) : SecureStore.deleteItemAsync(KEY)).catch(() => undefined);
}

void SecureStore.getItemAsync(KEY)
  .then((v) => {
    if (v && !usePendingFriend.getState().code) usePendingFriend.setState({ code: v });
  })
  .catch(() => undefined);
