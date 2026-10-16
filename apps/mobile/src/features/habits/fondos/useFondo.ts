import { create } from "zustand";
import * as SecureStore from "expo-secure-store";
import type { FondoId } from "./index";

// Fondo elegido para Hábitos (se recuerda en el teléfono). Por defecto, el crema
// de la app. Los que no tiene se bloquean (ver useFondosTiene).
const KEY = "recallyah.habitos-fondo";

export const useFondo = create<{ id: FondoId; set: (id: FondoId) => void }>((set) => ({
  id: "crema",
  set: (id) => {
    set({ id });
    void SecureStore.setItemAsync(KEY, id).catch(() => undefined);
  },
}));

void SecureStore.getItemAsync(KEY)
  .then((v) => {
    if (v) useFondo.setState({ id: v as FondoId });
  })
  .catch(() => undefined);
