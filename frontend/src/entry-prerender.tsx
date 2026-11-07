import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import LandingPage from '@/features/landing/LandingPage';
import PrivacyScreen from '@/features/legal/screens/PrivacyScreen';
import TermsScreen from '@/features/legal/screens/TermsScreen';
import ComparativasPage from '@/features/landing/content/ComparativasPage';
import BlogIndexPage from '@/features/landing/content/BlogIndexPage';
import HabitoQueDuraPost from '@/features/landing/content/HabitoQueDuraPost';

interface RouteDef {
  path: string;
  Component: () => React.JSX.Element;
  title: string;
  description: string;
}

// Rutas públicas prerenderizadas a HTML estático en el build. Si se agrega una
// ruta pública nueva en main.tsx, hay que sumarla también aquí.
export const PRERENDER_ROUTES: RouteDef[] = [
  {
    path: '/',
    Component: LandingPage,
    title: 'Recallyah — rutinas, hábitos y notas en un solo sistema',
    description:
      'Recallyah conecta rutinas, hábitos y notas en un solo sistema. Capturá en segundos —incluso hablando— y mirá tu progreso real.',
  },
  {
    path: '/legal/privacidad',
    Component: PrivacyScreen,
    title: 'Política de Privacidad — Recallyah',
    description: 'Qué datos guarda Recallyah, dónde y para qué.',
  },
  {
    path: '/legal/terminos',
    Component: TermsScreen,
    title: 'Términos y Condiciones — Recallyah',
    description: 'Condiciones de uso de Recallyah.',
  },
  {
    path: '/comparativas',
    Component: ComparativasPage,
    title: 'Recallyah vs. Habitica, Streaks y Loop Habit Tracker',
    description:
      'Comparativa de Recallyah frente a otras apps de hábitos: Habitica, Streaks y Loop Habit Tracker. En qué se parecen y en qué se diferencian.',
  },
  {
    path: '/blog',
    Component: BlogIndexPage,
    title: 'Blog de Recallyah',
    description: 'Notas cortas sobre hábitos, rutinas y constancia.',
  },
  {
    path: '/blog/como-crear-un-habito-que-dure',
    Component: HabitoQueDuraPost,
    title: 'Cómo crear un hábito que realmente dure — Blog de Recallyah',
    description:
      'Por qué la mayoría de los hábitos se abandonan antes del mes y qué cambiar para que el tuyo sí se sostenga.',
  },
];

export function renderRoute(path: string) {
  const route = PRERENDER_ROUTES.find((r) => r.path === path);
  if (!route) throw new Error(`No hay ruta de prerender para ${path}`);
  const html = renderToString(
    <StaticRouter location={path}>
      <route.Component />
    </StaticRouter>,
  );
  return { html, title: route.title, description: route.description };
}
