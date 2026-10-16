import {
  appDaysResponseSchema,
  authResponseSchema,
  authUserSchema,
  dataSnapshotSchema,
  logoutAllResponseSchema,
  loginInputSchema,
  meResponseSchema,
  okSchema,
  registerInputSchema,
  type AuthResponse,
  type AuthUser,
  type DataSnapshot,
  type LoginInput,
  type OnboardingProfile,
  type RegisterInput,
} from "@recallyah/schemas";
import type { ZodType } from "zod";
import { ApiError } from "./errors";
import { createMemoryTokenStorage, type TokenStorage } from "./storage";

// Transporte de la sesión:
//   - "token"  (mobile): la cookie httpOnly del backend NO viaja desde el cliente
//              nativo, así que pedimos el JWT en el body (header `X-Auth-Mode:
//              token`), lo guardamos en `storage` y lo mandamos como
//              `Authorization: Bearer` en cada request.
//   - "cookie" (web):    la sesión viaja en la cookie httpOnly; no se toca el token.
// NOTA: el backend NO usa refresh token. Es un único JWT (7 días) con revocación
// por `tokenVersion`. Ante un 401 se descarta el token y se reautentica (login).
export type AuthMode = "token" | "cookie";

export interface ApiClientConfig {
  /** Base absoluta del backend, incluido el prefijo. P.ej. `http://10.0.0.5:8787/api`. */
  baseUrl: string;
  /** Dónde persistir el JWT (mobile: expo-secure-store). Por defecto, en memoria. */
  storage?: TokenStorage;
  /** Transporte de sesión. Por defecto `"token"` (mobile). */
  authMode?: AuthMode;
  /** Se invoca ante un 401 no silencioso (p.ej. para volver al login). */
  onUnauthorized?: () => void;
  /** `fetch` inyectable (tests / polyfills). Por defecto el global. */
  fetch?: typeof fetch;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Si es true, un 401 NO dispara `onUnauthorized` (útil para `/auth/me`). */
  silent401?: boolean;
  /** Si se pasa, valida (y estrecha el tipo de) la respuesta con este schema. */
  schema?: ZodType;
}

function messageOf(data: unknown): string {
  if (data && typeof data === "object" && "message" in data) {
    const m = (data as { message: unknown }).message;
    if (Array.isArray(m)) return m.join(", ");
    if (typeof m === "string") return m;
  }
  return "Error de red";
}

export function createApiClient(config: ApiClientConfig) {
  const base = config.baseUrl.replace(/\/+$/, "");
  const authMode = config.authMode ?? "token";
  const storage = config.storage ?? createMemoryTokenStorage();
  const doFetch = config.fetch ?? fetch;

  // Cache en memoria del token para no pegarle a SecureStore (async) en cada
  // request. Se hidrata una vez (lazy) desde `storage`.
  let token: string | null = null;
  let loaded = false;

  async function ensureToken(): Promise<void> {
    if (loaded || authMode !== "token") return;
    token = await storage.get();
    loaded = true;
  }

  async function setToken(next: string | null): Promise<void> {
    token = next;
    loaded = true;
    if (authMode !== "token") return;
    if (next) await storage.set(next);
    else await storage.clear();
  }

  async function request<T = unknown>(
    path: string,
    opts: RequestOptions = {},
  ): Promise<T> {
    await ensureToken();

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (authMode === "token") {
      headers["X-Auth-Mode"] = "token";
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    const res = await doFetch(base + path, {
      method: opts.method ?? "GET",
      headers,
      credentials: authMode === "cookie" ? "include" : "omit",
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });

    const text = await res.text();
    const data: unknown = text ? JSON.parse(text) : null;

    if (res.status === 401) {
      // El Bearer murió: lo descartamos para no reintentar con un token inválido.
      await setToken(null);
      if (!opts.silent401) config.onUnauthorized?.();
      throw new ApiError(401, messageOf(data));
    }

    if (!res.ok) throw new ApiError(res.status, messageOf(data));

    return (opts.schema ? opts.schema.parse(data) : data) as T;
  }

  // login/register/google: separa el token (modo nativo) del usuario y lo guarda.
  async function persistAuth(res: AuthResponse): Promise<AuthUser> {
    const { token: next, ...user } = res;
    if (authMode === "token" && next) await setToken(next);
    return user;
  }

  return {
    /** Hidrata el token desde el almacenamiento (llamar al arrancar la app). */
    async restoreSession(): Promise<void> {
      await ensureToken();
    },
    /** ¿Hay un token en memoria? (no garantiza que siga válido en el server). */
    hasToken(): boolean {
      return token !== null;
    },

    async register(input: RegisterInput): Promise<AuthUser> {
      const body = registerInputSchema.parse(input);
      const res = await request<AuthResponse>("/auth/register", {
        method: "POST",
        body,
        schema: authResponseSchema,
      });
      return persistAuth(res);
    },

    async login(input: LoginInput): Promise<AuthUser> {
      const body = loginInputSchema.parse(input);
      const res = await request<AuthResponse>("/auth/login", {
        method: "POST",
        body,
        schema: authResponseSchema,
      });
      return persistAuth(res);
    },

    // Canjea el ID token de Google Identity Services por nuestra sesión.
    async loginWithGoogle(idToken: string): Promise<AuthUser> {
      const res = await request<AuthResponse>("/auth/google", {
        method: "POST",
        body: { idToken },
        schema: authResponseSchema,
      });
      return persistAuth(res);
    },

    // "Iniciar sesión con Apple": canjea el identityToken por nuestra sesión.
    // `name` solo viene la primera vez (Apple no lo repite).
    async loginWithApple(identityToken: string, name?: string): Promise<AuthUser> {
      const res = await request<AuthResponse>("/auth/apple", {
        method: "POST",
        body: { identityToken, name },
        schema: authResponseSchema,
      });
      return persistAuth(res);
    },

    // Hidrata la sesión actual. Devuelve null si no hay sesión (401); relanza
    // ante fallos transitorios (red/5xx) para que el caller no asuma "deslogueado".
    async me(): Promise<AuthUser | null> {
      try {
        return await request<AuthUser | null>("/auth/me", {
          schema: meResponseSchema,
          silent401: true,
        });
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },

    async logout(): Promise<void> {
      try {
        await request("/auth/logout", {
          method: "POST",
          silent401: true,
          schema: okSchema,
        });
      } finally {
        await setToken(null);
      }
    },

    // Actualiza el perfil: el nombre y el consentimiento de IA. Devuelve el
    // usuario actualizado (la fuente de verdad de `aiConsent` es el servidor).
    async updateProfile(patch: {
      name?: string;
      aiConsent?: boolean;
      onboardingProfile?: OnboardingProfile;
    }): Promise<AuthUser> {
      return await request<AuthUser>("/auth/me", {
        method: "PATCH",
        body: patch,
        schema: authUserSchema,
      });
    },

    // Activa el plan Pro (v1 self-serve, sin cobro). Devuelve el usuario ya Pro
    // para refrescar el estado de sesión.
    async activatePro(): Promise<AuthUser> {
      return await request<AuthUser>("/auth/pro", {
        method: "POST",
        schema: authUserSchema,
      });
    },

    // Cierra TODAS las demás sesiones. El backend rota `tokenVersion` y, en modo
    // nativo, devuelve el token NUEVO (el Bearer viejo de este equipo ya cayó).
    async logoutOtherSessions(): Promise<void> {
      const res = await request<{ ok: true; token?: string }>(
        "/auth/logout-all",
        { method: "POST", schema: logoutAllResponseSchema },
      );
      if (authMode === "token" && res.token) await setToken(res.token);
    },

    // Cambia la contraseña (exige la actual). El backend rota el token de sesión
    // y, en modo nativo, devuelve el NUEVO — hay que reemplazarlo o el Bearer
    // viejo cae en la siguiente request.
    async changePassword(currentPassword: string, newPassword: string): Promise<void> {
      const res = await request<{ ok: true; token?: string }>(
        "/auth/change-password",
        {
          method: "POST",
          body: { currentPassword, newPassword },
          schema: logoutAllResponseSchema,
        },
      );
      if (authMode === "token" && res.token) await setToken(res.token);
    },

    // Borra la cuenta y TODO su contenido (irreversible) y olvida la sesión local.
    async deleteAccount(): Promise<void> {
      try {
        await request("/auth/account", { method: "DELETE", schema: okSchema });
      } finally {
        await setToken(null);
      }
    },

    async requestPasswordReset(email: string): Promise<void> {
      await request("/auth/forgot-password", {
        method: "POST",
        body: { email },
        silent401: true,
        schema: okSchema,
      });
    },

    async resetPassword(resetToken: string, password: string): Promise<void> {
      await request("/auth/reset-password", {
        method: "POST",
        body: { token: resetToken, password },
        silent401: true,
        schema: okSchema,
      });
    },

    async verifyEmail(verifyToken: string): Promise<void> {
      await request("/auth/verify-email", {
        method: "POST",
        body: { token: verifyToken },
        silent401: true,
        schema: okSchema,
      });
    },

    // Reenvía el correo de verificación al usuario autenticado (idempotente en el
    // backend: no hace nada si ya está verificado).
    async resendVerification(): Promise<void> {
      await request("/auth/resend-verification", {
        method: "POST",
        schema: okSchema,
      });
    },

    // --- Compras (Pro) ---
    // Manda el recibo de la tienda al backend, que se lo pregunta a la TIENDA. El
    // Pro solo se prende si el servidor lo confirma: nunca se refleja "sos Pro"
    // por el hecho de que la compra local haya salido bien.
    async verifyPurchase(
      platform: "google" | "apple",
      purchaseToken: string,
    ): Promise<{ isPro: boolean; expiresAt: string | null }> {
      return await request<{ isPro: boolean; expiresAt: string | null }>("/billing/verify", {
        method: "POST",
        body: { platform, token: purchaseToken },
      });
    },

    // Al bajar a Free con más items de los que entran: elegir cuáles quedan activos
    // (el resto se congela). También sirve para intercambiar después.
    async setActiveItems(itemIds: string[]): Promise<void> {
      await request("/billing/plan/selection", {
        method: "POST",
        body: { itemIds },
        schema: okSchema,
      });
    },

    // --- Días de uso (racha de conexión) ---
    // Registra que HOY se usó la app. El día va SIEMPRE explícito y calculado en
    // el cliente: si se omite, el backend cae a su propio `todayKey()`, que corre
    // en la zona horaria del SERVIDOR (UTC en el VPS) — y a un usuario de Costa
    // Rica le registraría el día siguiente a partir de las 18:00. Devuelve la
    // lista completa de días.
    async touchAppDay(day: string): Promise<string[]> {
      const res = await request<{ appDays: string[] }>("/app-days/touch", {
        method: "POST",
        body: { day },
        schema: appDaysResponseSchema,
      });
      return res.appDays;
    },

    // --- Push nativo (Expo) ---
    // Registra el token de ESTE dispositivo. El backend hace upsert por token, así
    // que llamarlo en cada arranque es barato e idempotente.
    async registerPushToken(pushToken: string, platform: "ios" | "android"): Promise<void> {
      await request("/push-tokens", {
        method: "POST",
        body: { token: pushToken, platform },
        schema: okSchema,
      });
    },

    // Da de baja el token al cerrar sesión: si no, el próximo dueño del teléfono
    // (o la misma app con otra cuenta) seguiría recibiendo los push del anterior.
    async deletePushToken(pushToken: string): Promise<void> {
      await request("/push-tokens", {
        method: "DELETE",
        body: { token: pushToken },
        schema: okSchema,
      });
    },

    // --- Lectura del estado (GET /api/data) ---
    // Trae el snapshot completo del usuario (items, completions, notes, pet,
    // appDays, tags), validado contra dataSnapshotSchema. Requiere sesión: un
    // 401 dispara onUnauthorized (es una lectura principal, no silenciosa).
    async getSnapshot(): Promise<DataSnapshot> {
      return request<DataSnapshot>("/data", { schema: dataSnapshotSchema });
    },

    // Escape hatch tipado para endpoints aún no envueltos (writes de items en el
    // próximo pase). Pasale un `schema` para validar la respuesta.
    request,
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
