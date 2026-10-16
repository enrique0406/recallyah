import { ApiError, apiFetch, UNAUTHORIZED_EVENT } from './http';
import { IS_NATIVE, setAuthToken } from './native';

// Identidad nativa: nuestro backend emite la sesión (cookie httpOnly). Acá no
// guardamos tokens; la sesión actual se consulta con /auth/me y se cachea para
// lecturas sincrónicas de la UI (getUser).
export interface AuthUser {
  id: string;
  email: string | null;
  name: string | null;
  // Plan Pro (self-serve por ahora). El backend lo manda en /auth/me y login.
  isPro: boolean;
  emailVerified?: boolean;
  // Consentimiento para el asistente de IA (proveedor externo). Sin esto el
  // backend responde 403 en /ai/*. Vive en el servidor; acá solo se refleja.
  aiConsent?: boolean;
  // Respuestas del cuestionario de primer uso (null = no lo completó).
  onboardingProfile?: Record<string, unknown> | null;
  onboardingCompletado?: boolean;
}

let cachedUser: AuthUser | null = null;
// Quien muestre datos del usuario (Ajustes, asistente) se suscribe para
// redibujarse cuando cambia (editar nombre, aceptar el consentimiento…).
const listeners = new Set<() => void>();

function setUser(u: AuthUser | null): AuthUser | null {
  cachedUser = u;
  listeners.forEach((fn) => fn());
  return u;
}

export function subscribeUser(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getUser(): AuthUser | null {
  return cachedUser;
}

// Hidrata la sesión desde la cookie httpOnly.
//   - AuthUser | null  → respuesta clara del backend (logueado / sin sesión 401).
//   - lanza            → fallo TRANSITORIO (red, 429, 5xx): NO sabemos si hay
//                        sesión, así que NO asumimos logout. El caller muestra
//                        "sin conexión / reintentar" en vez de botar al landing.
// Antes cualquier error caía en `null` y te expulsaba aunque la sesión siguiera
// viva (un simple 429 o parpadeo de red te mandaba al landing).
export async function fetchSession(): Promise<AuthUser | null> {
  try {
    const u = await apiFetch<AuthUser | null>('/auth/me', { silent401: true });
    return setUser(u);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return setUser(null);
    throw err; // transitorio: que decida el caller (no es "sin sesión").
  }
}

// En móvil, el backend incluye `token` en el body (auth por Bearer): lo
// guardamos y lo separamos del usuario. En web no viene y esto es no-op.
type AuthResponse = AuthUser & { token?: string };

function persistFromAuth({ token, ...user }: AuthResponse): AuthUser {
  if (IS_NATIVE && token) setAuthToken(token);
  return setUser(user)!;
}

export async function signInEmail(email: string, password: string): Promise<AuthUser> {
  const res = await apiFetch<AuthResponse>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  return persistFromAuth(res);
}

export async function signUpEmail(
  email: string,
  password: string,
  name?: string,
  turnstileToken?: string,
): Promise<AuthUser> {
  const res = await apiFetch<AuthResponse>('/auth/register', {
    method: 'POST',
    body: { email, password, name },
    turnstileToken,
  });
  return persistFromAuth(res);
}

// Recibe el ID token de Google Identity Services y lo canjea por nuestra sesión.
export async function signInGoogle(idToken: string): Promise<AuthUser> {
  const res = await apiFetch<AuthResponse>('/auth/google', {
    method: 'POST',
    body: { idToken },
  });
  return persistFromAuth(res);
}

// Pide el correo de restablecimiento. El backend responde igual exista o no la
// cuenta (anti-enumeración), así que acá nunca falla por "no existe".
export async function requestPasswordReset(
  email: string,
  turnstileToken?: string,
): Promise<void> {
  await apiFetch('/auth/forgot-password', {
    method: 'POST',
    body: { email },
    silent401: true,
    turnstileToken,
  });
}

// Aplica la nueva contraseña con el token del enlace del correo.
export async function resetPassword(token: string, password: string): Promise<void> {
  await apiFetch('/auth/reset-password', { method: 'POST', body: { token, password }, silent401: true });
}

// Marca el correo como verificado con el token del enlace del correo.
export async function verifyEmailToken(token: string): Promise<void> {
  await apiFetch('/auth/verify-email', { method: 'POST', body: { token }, silent401: true });
}

// Activa el plan Pro (v1 self-serve, sin cobro). Actualiza el usuario cacheado
// para que isPro() lo lea al toque.
export async function activatePro(): Promise<AuthUser> {
  const u = await apiFetch<AuthUser>('/auth/pro', { method: 'POST' });
  return setUser(u)!;
}

export async function signOut(): Promise<void> {
  try {
    await apiFetch('/auth/logout', { method: 'POST', silent401: true });
  } finally {
    setUser(null);
    setAuthToken(null); // móvil: olvida el Bearer (no-op en web)
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
}

// Elimina la cuenta y TODO su contenido en el servidor de forma permanente
// (irreversible). Si el backend confirma, olvidamos la sesión local igual que en
// signOut. Si falla, se propaga el error: NO borramos la sesión local ni
// simulamos un borrado que no ocurrió.
export async function deleteAccount(): Promise<void> {
  await apiFetch('/auth/account', { method: 'DELETE' });
  setUser(null);
  setAuthToken(null); // móvil: olvida el Bearer (no-op en web)
  window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
}

// Cierra TODAS las demás sesiones (otros dispositivos / token comprometido). El
// backend sube tokenVersion y devuelve una cookie nueva para ESTE dispositivo,
// así seguimos logueados acá y los demás caen al próximo request (401).
export async function signOutOtherSessions(): Promise<void> {
  // El backend rota el token; en móvil recibimos el NUEVO en el body y lo
  // guardamos (si no, este dispositivo quedaría con un Bearer ya inválido).
  const res = await apiFetch<{ ok: true; token?: string }>('/auth/logout-all', { method: 'POST' });
  if (IS_NATIVE && res?.token) setAuthToken(res.token);
}

// Actualiza el perfil (nombre y/o consentimiento de la IA). Devuelve el usuario
// actualizado: la fuente de verdad es el servidor.
export async function updateProfile(patch: {
  name?: string;
  aiConsent?: boolean;
  // Idioma de la app: decide el idioma de los avisos del gecko (push).
  locale?: string;
  // Cuestionario de primer uso (objeto completo).
  onboardingProfile?: Record<string, unknown>;
}): Promise<AuthUser> {
  const u = await apiFetch<AuthUser>('/auth/me', { method: 'PATCH', body: patch });
  return setUser(u)!;
}

// Cambia la contraseña. El backend rota la sesión (cierra las demás) y devuelve
// la cookie nueva para este dispositivo; en móvil, el token nuevo en el body.
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const res = await apiFetch<{ ok: true; token?: string }>('/auth/change-password', {
    method: 'POST',
    body: { currentPassword, newPassword },
  });
  if (IS_NATIVE && res?.token) setAuthToken(res.token);
}

// Reenvía el correo de verificación.
export async function resendVerification(): Promise<void> {
  await apiFetch('/auth/resend-verification', { method: 'POST' });
}

export { UNAUTHORIZED_EVENT };
