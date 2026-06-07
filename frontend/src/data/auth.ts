import { apiFetch, UNAUTHORIZED_EVENT } from './http';

// Identidad nativa: nuestro backend emite la sesión (cookie httpOnly). Acá no
// guardamos tokens; la sesión actual se consulta con /auth/me y se cachea para
// lecturas sincrónicas de la UI (getUser).
export interface AuthUser {
  id: string;
  email: string | null;
  name: string | null;
}

let cachedUser: AuthUser | null = null;

function setUser(u: AuthUser | null): AuthUser | null {
  cachedUser = u;
  return u;
}

export function getUser(): AuthUser | null {
  return cachedUser;
}

// Hidrata la sesión desde la cookie httpOnly. Devuelve el usuario o null.
export async function fetchSession(): Promise<AuthUser | null> {
  try {
    const u = await apiFetch<AuthUser | null>('/auth/me', { silent401: true });
    return setUser(u);
  } catch {
    return setUser(null);
  }
}

export async function signInEmail(email: string, password: string): Promise<AuthUser> {
  const u = await apiFetch<AuthUser>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  return setUser(u)!;
}

export async function signUpEmail(
  email: string,
  password: string,
  name?: string,
): Promise<AuthUser> {
  const u = await apiFetch<AuthUser>('/auth/register', {
    method: 'POST',
    body: { email, password, name },
  });
  return setUser(u)!;
}

// Recibe el ID token de Google Identity Services y lo canjea por nuestra sesión.
export async function signInGoogle(idToken: string): Promise<AuthUser> {
  const u = await apiFetch<AuthUser>('/auth/google', {
    method: 'POST',
    body: { idToken },
  });
  return setUser(u)!;
}

export async function signOut(): Promise<void> {
  try {
    await apiFetch('/auth/logout', { method: 'POST', silent401: true });
  } finally {
    setUser(null);
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
}

export { UNAUTHORIZED_EVENT };
