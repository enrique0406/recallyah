import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.tsx';
import { useStore } from './data/store';
import { useTheme } from './data/theme';
import { useTagColors } from './data/tagColors';

function Root() {
  const hydrate = useStore((s) => s.hydrate);
  const hydrated = useStore((s) => s.hydrated);
  const initTheme = useTheme((s) => s.init);
  const initTagColors = useTagColors((s) => s.init);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initTheme();
    initTagColors();
    void hydrate().then(() => setReady(true));
  }, [hydrate, initTheme, initTagColors]);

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
