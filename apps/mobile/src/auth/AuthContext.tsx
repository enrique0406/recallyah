import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter, useSegments, type Href } from "expo-router";
import type { AuthUser } from "@recallyah/schemas";
import { api } from "../lib/api";
import { queryClient } from "../lib/query";
import { bootMark } from "../lib/boottrace";
import { unregisterPushToken } from "../features/notifications/pushToken";
import { needsOnboarding } from "../features/onboarding/status";
import { usePendingGym } from "../features/gym/pendingGym";
import { usePendingFriend } from "../features/friends/pendingFriend";
import { hydrateOnboarding } from "../features/onboarding/localProfile";

type Status = "loading" | "authed" | "guest";

interface AuthValue {
  user: AuthUser | null;
  status: Status;
  /** Setea el usuario tras un login/registro exitoso (o null al desloguear). */
  setUser: (user: AuthUser | null) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

// Rutas accesibles SIN sesión. El resto del árbol exige usuario.
const PUBLIC_ROUTES = ["bienvenida", "login", "register"];

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<Status>("loading");

  // Bootstrap: hidrata el token del llavero (SecureStore) y valida la sesión
  // contra el backend. Sin token => invitado sin pegarle al server.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        bootMark("bootstrap sesión: leyendo token (SecureStore)");
        await api.restoreSession();
        if (!api.hasToken()) {
          bootMark("sin token → invitado (no pega al server)");
          if (active) setStatus("guest");
          return;
        }
        bootMark("token OK → GET /auth/me …");
        const me = await api.me();
        bootMark(`← /auth/me respondió (${me ? "authed" : "guest"})`);
        if (!active) return;
        const hydrated = me ? await hydrateOnboarding(me) : null;
        if (!active) return;
        setUserState(hydrated);
        setStatus(hydrated ? "authed" : "guest");
      } catch {
        // Fallo transitorio (red): tratamos como invitado; el login reintenta.
        bootMark("bootstrap sesión falló (red) → invitado");
        if (active) setStatus("guest");
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const setUser = (next: AuthUser | null) => {
    if (!next) {
      setUserState(null);
      setStatus("guest");
      return;
    }
    setStatus("authed");
    setUserState(next);
    void hydrateOnboarding(next).then((hydrated) => {
      setUserState(hydrated);
    });
  };

  const signOut = async () => {
    try {
      // ANTES del logout: el DELETE necesita el JWT que `api.logout()` borra. Sin
      // esto, el teléfono seguiría recibiendo los push del gecko de la cuenta que
      // acaba de cerrar sesión.
      await unregisterPushToken();
      await api.logout();
    } finally {
      setUser(null);
      // El cache de react-query es GLOBAL y sobrevive al cambio de usuario: sin
      // esto, quien entre después ve por un instante el snapshot y el SALDO del
      // anterior (gcTime son 24h). Con monedas eso es especialmente feo — son
      // números que la gente mira.
      queryClient.clear();
    }
  };

  useProtectedRoute(status, user);

  const value = useMemo<AuthValue>(
    () => ({ user, status, setUser, signOut }),
    [user, status],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Redirige según la sesión: invitado fuera de una ruta pública -> /bienvenida;
// usuario en una ruta pública (o en la raíz) -> /home. No hace nada mientras
// se resuelve el bootstrap (status "loading").
function useProtectedRoute(status: Status, user: AuthUser | null) {
  const segments = useSegments();
  const router = useRouter();
  const gymToken = usePendingGym((s) => s.token);
  const friendCode = usePendingFriend((s) => s.code);

  useEffect(() => {
    if (status === "loading") return;
    const first = segments[0];
    // QR del gimnasio y enlace de amigo: la pantalla misma pide sesión (y
    // guarda el código para retomarlo al entrar).
    if (first === "gym" || first === "amigo") return;
    const onPublic = typeof first === "string" && PUBLIC_ROUTES.includes(first);

    // Cast a Href: la generación de typed-routes de expo-router es inestable en
    // este setup (incluye archivos de src como si fueran rutas). Los targets son
    // válidos en runtime: "/login" y "/" (home = index del grupo (tabs)).
    const go = (href: string) => router.replace(href as unknown as Href);
    if (!user && !onPublic) go("/bienvenida");
    // QR pendiente: primero el gimnasio (sin cuestionario inicial, spec 1.4.5).
    else if (user && gymToken) go(`/gym/${gymToken}`);
    else if (user && friendCode && !needsOnboarding(user)) go(`/amigo/${friendCode}`);
    else if (user && onPublic) go(needsOnboarding(user) ? "/onboarding" : "/");
    else if (user && needsOnboarding(user) && first !== "onboarding") go("/onboarding");
    else if (user && !needsOnboarding(user) && first === "onboarding") go("/");
  }, [status, user, segments, router, gymToken, friendCode]);
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
