import { create } from "zustand";
import * as SecureStore from "expo-secure-store";

// QR del gimnasio escaneado ANTES de iniciar sesión (spec 1.4, pasos 1–2): se
// recuerda el token para abrir la pantalla del gimnasio apenas entre, y
// mientras haya uno pendiente NO se muestra el cuestionario inicial (1.4.5).
const KEY = "recallyah.gym-pendiente";

export const usePendingGym = create<{ token: string | null }>(() => ({ token: null }));

export function setPendingGym(token: string | null): void {
  usePendingGym.setState({ token });
  void (token ? SecureStore.setItemAsync(KEY, token) : SecureStore.deleteItemAsync(KEY)).catch(() => undefined);
}

void SecureStore.getItemAsync(KEY)
  .then((v) => {
    if (v && !usePendingGym.getState().token) usePendingGym.setState({ token: v });
  })
  .catch(() => undefined);
