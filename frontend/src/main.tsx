/* eslint-disable react-refresh/only-export-components -- archivo de entrada, sin HMR de componentes */
import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';
import '@/index.css';
import App from '@/app/App';
import AuthScreen from '@/features/auth/screens/AuthScreen';
import LandingPage from '@/features/landing/LandingPage';
import PrivacyScreen from '@/features/legal/screens/PrivacyScreen';
import TermsScreen from '@/features/legal/screens/TermsScreen';
import ComparativasPage from '@/features/landing/content/ComparativasPage';
import BlogIndexPage from '@/features/landing/content/BlogIndexPage';
import HabitoQueDuraPost from '@/features/landing/content/HabitoQueDuraPost';
import { useStore } from '@/data/store';
import { useTheme } from '@/data/theme';
import { fetchSession, UNAUTHORIZED_EVENT, type AuthUser } from '@/data/auth';
import ErrorBoundary from '@/shared/ui/ErrorBoundary';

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

function Root() {
  const navigate = useNavigate();
  const hydrate = useStore((s) => s.hydrate);
  const hydrated = useStore((s) => s.hydrated);
  const reset = useStore((s) => s.reset);
  const initTheme = useTheme((s) => s.init);

  // undefined = cargando sesión; null = sin sesión; AuthUser = autenticado.
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const [ready, setReady] = useState(false);
  // La app REQUIERE internet: si la carga del backend falla, mostramos error.
  const [offline, setOffline] = useState(false);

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
  useEffect(() => {
    void fetchSession().then(setUser);
    const onUnauth = () => {
      setUser(null);
      setReady(false);
      setOffline(false);
      reset();
      navigate('/'); // logout / 401 → vuelve al landing
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauth);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauth);
  }, [reset, navigate]);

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

  if (user === undefined) return null;
  // Sin sesión: landing público + auth + legales.
  if (!user) {
    return (
      <Routes>
        <Route path="/auth" element={<AuthScreen onAuthed={handleAuthed} />} />
        <Route path="/legal/privacidad" element={<PrivacyScreen />} />
        <Route path="/legal/terminos" element={<TermsScreen />} />
        <Route path="/comparativas" element={<ComparativasPage />} />
        <Route path="/blog" element={<BlogIndexPage />} />
        <Route path="/blog/como-crear-un-habito-que-dure" element={<HabitoQueDuraPost />} />
        <Route path="*" element={<LandingPage />} />
      </Routes>
    );
  }
  if (offline) return <OfflineScreen onRetry={retry} />;
  if (!ready || !hydrated) return null;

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
