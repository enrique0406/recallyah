/* eslint-disable react-refresh/only-export-components -- archivo de entrada, sin HMR de componentes */
import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import '@/index.css';
import App from '@/app/App';
import AuthScreen from '@/features/auth/screens/AuthScreen';
import ResetPasswordScreen from '@/features/auth/screens/ResetPasswordScreen';
import VerifyEmailScreen from '@/features/auth/screens/VerifyEmailScreen';
import LandingPage from '@/features/landing/LandingPage';
import PrivacyScreen from '@/features/legal/screens/PrivacyScreen';
import TermsScreen from '@/features/legal/screens/TermsScreen';
import RefundScreen from '@/features/legal/screens/RefundScreen';
import { useStore } from '@/data/store';
import { useTheme } from '@/data/theme';
import { fetchSession, UNAUTHORIZED_EVENT, type AuthUser } from '@/data/auth';
import ErrorBoundary from '@/shared/ui/ErrorBoundary';
import AppSkeleton from '@/shared/ui/AppSkeleton';

function OfflineScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '1rem',
        padding: '2rem',
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>Sin conexión</div>
      <div style={{ color: 'var(--ink-soft)', maxWidth: '22rem', lineHeight: 1.5 }}>
        Recallyah necesita internet para funcionar. Revisá tu conexión e intentá de nuevo.
      </div>
      <button className="btn-primary" style={{ width: 'auto' }} onClick={onRetry}>
        Reintentar
      </button>
    </div>
  );
}

// Deploy "solo waitlist" (Vercel sin backend): cuando VITE_WAITLIST_ONLY=true,
// la app NO consulta sesión ni monta /auth ni la app; solo muestra el landing.
const WAITLIST_ONLY = import.meta.env.VITE_WAITLIST_ONLY === 'true';

function Root() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const hydrate = useStore((s) => s.hydrate);
  const hydrated = useStore((s) => s.hydrated);
  const reset = useStore((s) => s.reset);
  const initTheme = useTheme((s) => s.init);

  // undefined = cargando sesión; null = sin sesión; AuthUser = autenticado.
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const [ready, setReady] = useState(false);
  // La app REQUIERE internet: si la carga del backend falla, mostramos error.
  const [offline, setOffline] = useState(false);
  // La consulta de sesión (/auth/me) falló por algo TRANSITORIO (red/429/5xx),
  // no por falta de sesión. No es logout: ofrecemos reintentar, no el landing.
  const [sessionFailed, setSessionFailed] = useState(false);

  useEffect(() => {
    initTheme();
    // Los tags ya NO se hidratan de localStorage: vienen del snapshot /api/data
    // (ver useStore.hydrate). Purgamos el key viejo del Bloque 1 para que no
    // queden dos fuentes compitiendo.
    try {
      localStorage.removeItem('recallyah:tags');
    } catch {
      /* ignore */
    }
  }, [initTheme]);

  // Sesión nativa: consulta la cookie httpOnly al arrancar. El logout (manual o
  // por 401) dispara UNAUTHORIZED_EVENT y vuelve al login.
  // Consulta la sesión. Solo un 401 explícito (sin sesión) cae en `null` y va al
  // landing; un fallo transitorio marca sessionFailed → pantalla de reintento.
  const checkSession = useCallback(() => {
    setSessionFailed(false);
    void fetchSession()
      .then(setUser)
      .catch(() => setSessionFailed(true));
  }, []);

  useEffect(() => {
    if (WAITLIST_ONLY) return; // solo waitlist: no tocamos el backend de sesión
    checkSession();
    const onUnauth = () => {
      setUser(null);
      setReady(false);
      setOffline(false);
      reset();
      navigate('/'); // logout / 401 → vuelve al landing
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauth);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauth);
  }, [reset, navigate, checkSession]);

  // Hidrata desde el backend al autenticar. Sin cache local: si falla la red,
  // la app no puede funcionar → estado "sin conexión" con reintento.
  const userId = user?.id ?? null;
  // Solo dispara la carga async (sin setState síncrono → no rompe la regla de
  // effects). El estado se resuelve en .then/.catch.
  const runHydrate = useCallback(() => {
    void hydrate()
      .then(() => setReady(true))
      .catch(() => {
        setOffline(true);
        setReady(true);
      });
  }, [hydrate]);
  useEffect(() => {
    if (userId) runHydrate();
  }, [userId, runHydrate]);

  // Reintento desde la pantalla "sin conexión" (handler: setState permitido).
  const retry = () => {
    setOffline(false);
    setReady(false);
    runHydrate();
  };

  // Al autenticar, vamos a la app (la URL podría ser /auth).
  const handleAuthed = (u: AuthUser) => {
    setUser(u);
    navigate('/', { replace: true });
  };

  // Deploy "solo waitlist": únicamente el landing (waitlist) + páginas legales.
  // Sin /auth ni la app, y sin ninguna llamada al backend.
  if (WAITLIST_ONLY) {
    return (
      <Routes>
        <Route path="/legal/privacidad" element={<PrivacyScreen />} />
        <Route path="/legal/terminos" element={<TermsScreen />} />
        <Route path="/legal/reembolsos" element={<RefundScreen />} />
        <Route path="*" element={<LandingPage />} />
      </Routes>
    );
  }

  // Páginas de acción por token (enlaces de los correos). Son standalone y NO
  // dependen del estado de sesión: van ANTES del gating para que no las redirija
  // (App fuerza Rutinas al entrar) ni queden tapadas por el landing.
  if (pathname === '/restablecer-contrasena' || pathname === '/verificar-correo') {
    return (
      <Routes>
        <Route path="/restablecer-contrasena" element={<ResetPasswordScreen />} />
        <Route path="/verificar-correo" element={<VerifyEmailScreen />} />
      </Routes>
    );
  }

  // Aún no sabemos si hay sesión y la consulta falló por red/429/5xx: NO es
  // logout. Reintentar en vez de expulsar al landing ("nada que ver").
  if (user === undefined && sessionFailed) {
    return <OfflineScreen onRetry={checkSession} />;
  }
  if (user === undefined) return null;
  // Sin sesión: landing público + auth + legales.
  if (!user) {
    return (
      <Routes>
        <Route path="/auth" element={<AuthScreen onAuthed={handleAuthed} />} />
        <Route path="/legal/privacidad" element={<PrivacyScreen />} />
        <Route path="/legal/terminos" element={<TermsScreen />} />
        <Route path="/legal/reembolsos" element={<RefundScreen />} />
        <Route path="*" element={<LandingPage />} />
      </Routes>
    );
  }
  if (offline) return <OfflineScreen onRetry={retry} />;
  // Logueado y trayendo los datos del backend: skeleton (en vez de pantalla en
  // blanco) para que se sienta rápido y enmarque la app que viene.
  if (!ready || !hydrated) return <AppSkeleton />;

  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <Root />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
