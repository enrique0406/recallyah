/* eslint-disable react-refresh/only-export-components -- archivo de entrada, sin HMR de componentes */
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@/index.css';
import App from '@/app/App';
import StoryGate from '@/features/story/StoryGate';
import StoryAdmin from '@/features/story/StoryAdmin';
import AuthScreen from '@/features/auth/screens/AuthScreen';
import { useStore } from '@/data/store';
import { useTheme } from '@/data/theme';
import { useTagColors } from '@/data/tagColors';
import { fetchSession, UNAUTHORIZED_EVENT, type AuthUser } from '@/data/auth';

function Root() {
  const hydrate = useStore((s) => s.hydrate);
  const hydrated = useStore((s) => s.hydrated);
  const reset = useStore((s) => s.reset);
  const initTheme = useTheme((s) => s.init);
  const initTagColors = useTagColors((s) => s.init);

  // undefined = cargando sesión; null = sin sesión; AuthUser = autenticado.
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initTheme();
    initTagColors();
  }, [initTheme, initTagColors]);

  useEffect(() => {
    if (!window.location.pathname.startsWith('/historia')) return;
    document.documentElement.classList.add('story-scroll');
    return () => document.documentElement.classList.remove('story-scroll');
  }, []);

  // Sesión nativa: consulta la cookie httpOnly al arrancar. El logout (manual o
  // por 401) dispara UNAUTHORIZED_EVENT y vuelve al login.
  useEffect(() => {
    void fetchSession().then(setUser);
    const onUnauth = () => {
      setUser(null);
      setReady(false);
      reset();
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauth);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauth);
  }, [reset]);

  // Hidrata desde el backend al autenticar (una vez por usuario).
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!userId) return;
    void hydrate()
      .then(() => setReady(true))
      .catch(() => setReady(true));
  }, [userId, hydrate]);

  if (window.location.pathname.startsWith('/historia/admin')) return <StoryAdmin />;
  if (window.location.pathname.startsWith('/historia')) return <StoryGate />;

  if (user === undefined) return null;
  if (!user) return <AuthScreen onAuthed={setUser} />;
  if (!ready || !hydrated) return null;

  return (
    <BrowserRouter>
      <App />
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
