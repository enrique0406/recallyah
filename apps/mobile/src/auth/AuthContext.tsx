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
const PUBLIC_ROUTES = ["login", "register"];

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<Status>("loading");

  // Bootstrap: hidrata el token del llavero (SecureStore) y valida la sesión
  // contra el backend. Sin token => invitado sin pegarle al server.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await api.restoreSession();
        if (!api.hasToken()) {
          if (active) setStatus("guest");
          return;
        }
        const me = await api.me();
        if (!active) return;
        setUserState(me);
        setStatus(me ? "authed" : "guest");
      } catch {
        // Fallo transitorio (red): tratamos como invitado; el login reintenta.
        if (active) setStatus("guest");
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const setUser = (next: AuthUser | null) => {
    setUserState(next);
    setStatus(next ? "authed" : "guest");
  };

  const signOut = async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
    }
  };

  useProtectedRoute(status, user);

  const value = useMemo<AuthValue>(
    () => ({ user, status, setUser, signOut }),
    [user, status],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Redirige según la sesión: invitado fuera de una ruta pública -> /login;
// usuario en una ruta pública (o en la raíz) -> /home. No hace nada mientras
// se resuelve el bootstrap (status "loading").
function useProtectedRoute(status: Status, user: AuthUser | null) {
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (status === "loading") return;
    const first = segments[0];
    const onPublic = typeof first === "string" && PUBLIC_ROUTES.includes(first);

    if (!user && !onPublic) {
      router.replace("/login");
    } else if (user && onPublic) {
      // Con sesión y en una ruta pública (login/registro) → a la home (Rutinas,
      // el index del grupo (tabs)). El cast evita el ruido de los tipos de ruta
      // de expo-router (se regeneran limpios en el build); "/" es válido en runtime.
      router.replace("/" as unknown as Href);
    }
  }, [status, user, segments, router]);
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
