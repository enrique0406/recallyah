// Cliente HTTP tipado contra el backend NestJS de Recallyah.
// Valida las respuestas con @recallyah/schemas y maneja la sesión (JWT) según el
// transporte: Bearer + expo-secure-store en mobile, cookie httpOnly en web.
export { createApiClient } from "./client";
export type {
  ApiClient,
  ApiClientConfig,
  AuthMode,
  RequestOptions,
} from "./client";
export { ApiError } from "./errors";
export { createMemoryTokenStorage } from "./storage";
export type { TokenStorage } from "./storage";
