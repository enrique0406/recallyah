import { useEffect } from 'react';
import { Route, Routes, useLocation, type Location } from 'react-router-dom';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { useStore } from '@/data/store';
import { useReminders } from '@/data/reminders';
import TabBar from '@/app/shell/TabBar';
import DesktopShell from '@/app/shell/DesktopShell';
import ChatSheet from '@/features/assistant/components/ChatSheet';
import HabitCounterSheet from '@/features/habits/components/HabitCounterSheet';
import HabitDrawer from '@/features/habits/components/HabitDrawer';
import RoutinesScreen from '@/features/routines/screens/RoutinesScreen';
import HabitsScreen from '@/features/habits/screens/HabitsScreen';
import HabitDetailScreen from '@/features/habits/screens/HabitDetailScreen';
import NotesScreen from '@/features/notes/screens/NotesScreen';
import NoteDetailScreen from '@/features/notes/screens/NoteDetailScreen';
import CalendarScreen from '@/features/calendar/screens/CalendarScreen';
import ConfigScreen from '@/features/config/screens/ConfigScreen';
import PrivacyScreen from '@/features/legal/screens/PrivacyScreen';
import TermsScreen from '@/features/legal/screens/TermsScreen';
import RefundScreen from '@/features/legal/screens/RefundScreen';
import Toaster from '@/shared/ui/Toaster';
import GeckoToaster from '@/features/notifications/GeckoToaster';
import { useGeckoFeed } from '@/features/notifications/useGeckoFeed';
import ProModalHost from '@/features/config/ProModalHost';
import CoinBar from '@/features/coins/CoinBar';
import DailyRewardCard from '@/features/coins/DailyRewardCard';
import StoreScreen from '@/features/coins/screens/StoreScreen';

export default function App() {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const location = useLocation();
  const { pathname } = location;
  // La tienda se abre como modal SOBRE la pantalla donde estabas: al navegar se
  // guarda esa pantalla como `backgroundLocation`. Con eso, las rutas de fondo se
  // renderizan con la ubicación anterior (para que se siga viendo la app detrás)
  // y la tienda se dibuja encima como overlay.
  //
  // SOLO en escritorio: ahí la tienda es un modal flotante. En responsive/móvil
  // la tienda NO es modal, así que si renderizáramos el fondo, la tienda quedaría
  // APILADA debajo (p. ej. debajo de Rutinas). En móvil la queremos como su
  // propia sección → ruta normal (sin fondo detrás).
  const backgroundLocation = isDesktop
    ? (location.state as { backgroundLocation?: Location } | null)?.backgroundLocation
    : undefined;
  const items = useStore((s) => s.items);
  const hydrated = useStore((s) => s.hydrated);

  // Cada cambio de ruta vuelve el scroll arriba: el contenedor `.screen` se
  // reutiliza entre rutas y conservaba la posición anterior (p. ej. entrar a una
  // política y aparecer al fondo).
  useEffect(() => {
    document.querySelector<HTMLElement>('.app-shell .screen')?.scrollTo(0, 0);
  }, [pathname]);

  // Recordatorios de los eventos con hora de aviso (mientras la app esté abierta).
  useReminders(items);

  // Notificaciones del gecko: al cargar el snapshot, trae las pendientes del
  // motor backend y las muestra como toasts.
  useGeckoFeed(hydrated);

  return (
    <div className="app-shell app-enter">
      <DesktopShell />
      {/* Fuera de <Routes>: el HUD de monedas tiene que verse en TODAS las
          secciones, no en una. Ocupa el lugar que tenía el botón flotante de Pro,
          que se retiró: Pro pasó a vivir dentro de la tienda. */}
      <CoinBar />
      <Routes location={backgroundLocation ?? location}>
        <Route path="/" element={<RoutinesScreen />} />
        <Route path="/habitos" element={<HabitsScreen />} />
        <Route path="/habitos/:id" element={<HabitDetailScreen />} />
        <Route path="/notas" element={<NotesScreen />} />
        <Route path="/notas/:id" element={<NoteDetailScreen />} />
        <Route path="/calendario" element={<CalendarScreen />} />
        <Route path="/config" element={<ConfigScreen />} />
        <Route path="/tienda" element={<StoreScreen />} />
        <Route path="/legal/privacidad" element={<PrivacyScreen />} />
        <Route path="/legal/terminos" element={<TermsScreen />} />
        <Route path="/legal/reembolsos" element={<RefundScreen />} />
      </Routes>
      {/* Overlay: la tienda encima de la ruta de fondo (deja ver la app detrás). */}
      {backgroundLocation ? (
        <Routes>
          <Route path="/tienda" element={<StoreScreen />} />
        </Routes>
      ) : null}
      <ChatSheet />
      <HabitCounterSheet />
      <HabitDrawer />
      <TabBar />
      <Toaster />
      <GeckoToaster />
      <ProModalHost />
      <DailyRewardCard />
    </div>
  );
}
