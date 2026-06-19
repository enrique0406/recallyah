import { createApiClient } from "@recallyah/api-client";
import { secureStoreTokenStorage } from "./secure-store-storage";

// Base absoluta del backend NestJS. La cookie httpOnly no viaja desde el cliente
// nativo, así que mobile siempre va por Bearer (authMode "token").
//
// En dev apuntá a la IP de tu LAN (no `localhost`: en un dispositivo físico eso
// es el propio teléfono). Definí `EXPO_PUBLIC_API_URL` en `.env` o al lanzar:
//   EXPO_PUBLIC_API_URL=http://192.168.0.10:8787/api
const baseUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8787/api";

export const api = createApiClient({
  baseUrl,
  authMode: "token",
  storage: secureStoreTokenStorage,
  onUnauthorized: () => {
    // El token murió (401). Cuando exista la pantalla de login con expo-router,
    // acá se redirige a `/login`. Por ahora el cliente ya olvidó el token.
  },
});
