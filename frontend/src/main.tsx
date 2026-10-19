/* eslint-disable react-refresh/only-export-components -- archivo de entrada, sin HMR de componentes */
import { StrictMode, Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import '@/index.css';
import App from '@/app/App';
import StoryGate from '@/features/story/StoryGate';
import StoryAdmin from '@/features/story/StoryAdmin';
import AuthScreen from '@/features/auth/screens/AuthScreen';
import ResetPasswordScreen from '@/features/auth/screens/ResetPasswordScreen';
import VerifyEmailScreen from '@/features/auth/screens/VerifyEmailScreen';
import DeleteAccountScreen from '@/features/auth/screens/DeleteAccountScreen';
import DeleteAccountRequestScreen from '@/features/auth/screens/DeleteAccountRequestScreen';
import LandingPage from '@/features/landing/LandingPage';
import OpenAppPage from '@/features/landing/OpenAppPage';
import WhitelistPage from '@/features/landing/WhitelistPage';

// /board/gimnasios va en su propio chunk: el landing normal no lo descarga.
const GymPage = lazy(() => import('@/features/landing/gym/GymPage'));
const PersonalLegalPage = lazy(() => import('@/features/legal/PersonalLegalPage'));
const personalLegal = (doc: 'terminos' | 'privacidad' | 'reembolsos') => (
  <Suspense fallback={<div style={{ minHeight: '100vh', background: '#1b1018' }} />}>
    <PersonalLegalPage doc={doc} />
  </Suspense>
);
const BoardLegalPage = lazy(() => import('@/features/landing/gym/BoardLegalPage'));
const boardLegal = (doc: 'terminos' | 'privacidad') => (
  <Suspense fallback={<div style={{ minHeight: '100vh', background: '#fffbf3' }} />}>
    <BoardLegalPage doc={doc} />
  </Suspense>
);
const gymPage = (
  <Suspense fallback={<div style={{ minHeight: '100vh', background: '#1b1018' }} />}>
    <GymPage />
  </Suspense>
);
import SupportScreen from '@/features/support/screens/SupportScreen';
import { useStore } from '@/data/store';
import { useTheme } from '@/data/theme';
import { fetchSession, UNAUTHORIZED_EVENT, type AuthUser } from '@/data/auth';
import ErrorBoundary from '@/shared/ui/ErrorBoundary';
import SplashScreen from '@/shared/ui/SplashScreen';
import AppSkeleton from '@/shared/ui/AppSkeleton';
import { LanguageProvider } from '@/i18n/LanguageContext';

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

// La app web está DESACTIVADA: la web solo sirve el landing, la landing de
// gimnasios, los legales, soporte, la descarga de la app y los enlaces de correo
// (reset / verify). No consulta sesión ni monta /auth ni la app, sin depender de
// ninguna variable de entorno. Para reactivarla: volver a leer VITE_WAITLIST_ONLY.
const WAITLIST_ONLY = true;

// Secuencia de arranque en 3 fases:
//   1) SPLASH  — el ícono de marca, ~1s (momento de marca).
//   2) SKELETON — el armazón de la app mientras se hidratan los datos. Tiene un
//      mínimo propio para que se VEA aunque el backend responda al instante.
//   3) APP     — la app real, con fade de entrada.
const SPLASH_MIN_MS = 1000; // el ícono de inicio: ~1 segundo
const SPLASH_OUT_MS = 520; // debe coincidir con splash-out/splash-zoom en index.css
const SKELETON_MIN_MS = 700; // mínimo visible del skeleton (aunque los datos ya estén)

type BootPhase = 'splash' | 'skeleton' | 'app';

// Orquesta las 3 fases. `appReady` = datos listos; `offline` corta a la pantalla
// de reintento en cualquier momento.
function Boot({
  appReady,
  offline,
  onRetry,
}: {
  appReady: boolean;
  offline: boolean;
  onRetry: () => void;
}) {
  const [phase, setPhase] = useState<BootPhase>('splash');
  const [splashLeaving, setSplashLeaving] = useState(false);
  const [skelMinDone, setSkelMinDone] = useState(false);

  // Fase 1 → 2: el splash dura SPLASH_MIN_MS, hace su "bloom" de salida y cede al
  // skeleton (que ya está detrás, listo para el reveal).
  useEffect(() => {
    // DIAGNÓSTICO TEMPORAL: si NO ves este log al abrir la app, corrés un bundle
    // viejo (service worker cacheado). Se puede borrar.
    console.log('[recallyah] arranque v3: splash 1s → skeleton → app');
    const t1 = setTimeout(() => setSplashLeaving(true), SPLASH_MIN_MS);
    const t2 = setTimeout(() => setPhase('skeleton'), SPLASH_MIN_MS + SPLASH_OUT_MS);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  // Fase 2: mínimo visible del skeleton.
  useEffect(() => {
    if (phase !== 'skeleton') return;
    const t = setTimeout(() => setSkelMinDone(true), SKELETON_MIN_MS);
    return () => clearTimeout(t);
  }, [phase]);

  // Fase 2 → 3: cuando el skeleton cumplió su mínimo y ya hay datos → app.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- transición explícita de la máquina de arranque
    if (phase === 'skeleton' && skelMinDone && appReady) setPhase('app');
  }, [phase, skelMinDone, appReady]);

  if (offline) return <OfflineScreen onRetry={onRetry} />;
  if (phase === 'app') return <App />;

  // Splash y skeleton: el skeleton se mantiene montado en ambas fases (no
  // remonta), y el splash lo cubre encima solo en la fase 1.
  return (
    <>
      <AppSkeleton />
      {phase === 'splash' && <SplashScreen leaving={splashLeaving} />}
    </>
  );
}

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

  useEffect(() => {
    if (!window.location.pathname.startsWith('/historia')) return;
    document.documentElement.classList.add('story-scroll');
    return () => document.documentElement.classList.remove('story-scroll');
  }, []);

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
    // eslint-disable-next-line react-hooks/set-state-in-effect -- inicia la consulta al montar y limpia su error previo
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

  // La historia es pública (su propio StoryGate pide el email, no sesión de la
  // app): va ANTES que cualquier chequeo de auth/hidratación de abajo.
  if (window.location.pathname.startsWith('/historia/admin')) return <StoryAdmin />;
  if (window.location.pathname.startsWith('/historia')) return <StoryGate />;
  // La landing para gimnasios es pública: se ve igual con o sin sesión iniciada.
  if (['/board/gimnasios', '/gimnasios'].includes(window.location.pathname)) return gymPage;

  // Al autenticar, vamos a la app (la URL podría ser /auth).
  const handleAuthed = (u: AuthUser) => {
    setUser(u);
    navigate('/', { replace: true });
  };

  // Deploy "solo waitlist": landing + waitlist + páginas legales + enlaces de
  // correo (reset / verify). Sin /auth ni la app completa.
  //
  // Importante: /restablecer-contrasena y /verificar-correo DEBEN vivir acá.
  // Los correos de Brevo (Nest) apuntan a APP_URL (= este dominio). Si estas
  // rutas no están en el bloque WAITLIST_ONLY, Vite las elimina en el build y
  // el enlace cae en el landing sin formulario. El POST va al Nest vía
  // VITE_BACKEND_URL (ver http.ts), no a las funciones /api de Vercel.
  if (WAITLIST_ONLY) {
    return (
      <Routes>
        <Route path="/restablecer-contrasena" element={<ResetPasswordScreen />} />
        <Route path="/verificar-correo" element={<VerifyEmailScreen />} />
        <Route path="/waitlist" element={<WhitelistPage />} />
        <Route path="/legal/privacidad" element={personalLegal('privacidad')} />
        <Route path="/legal/terminos" element={personalLegal('terminos')} />
        <Route path="/legal/reembolsos" element={personalLegal('reembolsos')} />
        {/* Play exige que esta URL responda siempre, aunque el deploy esté en
            modo waitlist: si cae al landing, el revisor la marca como rota.
            Acá va la versión por CORREO, no DeleteAccountScreen: esa hace login
            contra el backend, y en este deploy la base del API es `/api`
            relativo (Vercel), donde sólo vive /api/whitelist. Renderizarla acá
            daría un formulario que carga con 200 y falla al enviarse — peor que
            un 404, porque parece que anda. */}
        <Route path="/borrar-cuenta" element={<DeleteAccountRequestScreen />} />
        <Route path="/soporte" element={<SupportScreen />} />
        {/* Enlaces de amigo y QR del gimnasio: abren la app o mandan a descargarla. */}
        <Route path="/amigo/:code" element={<OpenAppPage kind="amigo" />} />
        <Route path="/gym/:token" element={<OpenAppPage kind="gym" />} />
        <Route path="/board/gimnasios" element={gymPage} />
        <Route path="/board/terminos" element={boardLegal('terminos')} />
        <Route path="/board/privacidad" element={boardLegal('privacidad')} />
        <Route path="/gimnasios" element={<Navigate to="/board/gimnasios" replace />} />
        <Route path="*" element={<LandingPage />} />
      </Routes>
    );
  }

  // Páginas de acción standalone. NO dependen del estado de sesión: van ANTES del
  // gating para que no las redirija (App fuerza Rutinas al entrar) ni queden
  // tapadas por el landing. Las dos primeras son enlaces de los correos;
  // /borrar-cuenta es la URL pública que exige Google Play (Data Safety) para
  // pedir el borrado sin instalar la app, y /soporte la que piden las dos tiendas
  // como contacto: ambas tienen que responder sin sesión y sin instalar nada.
  if (
    pathname === '/restablecer-contrasena' ||
    pathname === '/verificar-correo' ||
    pathname === '/borrar-cuenta' ||
    pathname === '/soporte' ||
    pathname.startsWith('/amigo/') ||
    pathname.startsWith('/gym/')
  ) {
    return (
      <Routes>
        <Route path="/restablecer-contrasena" element={<ResetPasswordScreen />} />
        <Route path="/verificar-correo" element={<VerifyEmailScreen />} />
        <Route path="/borrar-cuenta" element={<DeleteAccountScreen />} />
        <Route path="/soporte" element={<SupportScreen />} />
        <Route path="/amigo/:code" element={<OpenAppPage kind="amigo" />} />
        <Route path="/gym/:token" element={<OpenAppPage kind="gym" />} />
      </Routes>
    );
  }

  // Sin sesión CONFIRMADA: la home ES la app, así que el visitante cae en el login
  // (antes `/` mostraba el landing de marketing). La waitlist sigue viva y con su
  // formulario de Brevo, pero ya no en la puerta de entrada: vive en /waitlist.
  // El landing sólo se sigue usando en el deploy WAITLIST_ONLY de arriba.
  if (user === null) {
    return (
      <Routes>
        {/* SOLO en dev local: preview del recorrido real landing → auth → app
            con el backend propio corriendo. `import.meta.env.DEV` es false en
            cualquier build de producción (Vercel, con o sin WAITLIST_ONLY), así
            que esta ruta se cae del bundle — no cambia el comportamiento
            productivo descripto arriba. */}
        {import.meta.env.DEV && <Route path="/" element={<LandingPage />} />}
        <Route path="/board/gimnasios" element={gymPage} />
        <Route path="/gimnasios" element={<Navigate to="/board/gimnasios" replace />} />
        <Route path="/auth" element={<AuthScreen onAuthed={handleAuthed} />} />
        <Route path="/waitlist" element={<WhitelistPage />} />
        <Route path="/legal/privacidad" element={personalLegal('privacidad')} />
        <Route path="/legal/terminos" element={personalLegal('terminos')} />
        <Route path="/legal/reembolsos" element={personalLegal('reembolsos')} />
        <Route path="*" element={<Navigate to="/auth" replace />} />
      </Routes>
    );
  }
  // Consulta de sesión falló por algo transitorio (red/429/5xx): NO es logout.
  if (user === undefined && sessionFailed) {
    return <OfflineScreen onRetry={checkSession} />;
  }

  // Desde acá: chequeando sesión (undefined) o logueado → arranque en 3 fases
  // (splash 1s → skeleton → app). El skeleton aparece mientras se hidratan los
  // datos; al estar listos, entra la app.
  const appReady = !!user && ready && hydrated;
  return <Boot appReady={appReady} offline={offline} onRetry={retry} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <LanguageProvider>
          <Root />
        </LanguageProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
