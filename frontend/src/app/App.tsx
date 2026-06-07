import { Route, Routes } from 'react-router-dom';
import TabBar from '@/app/shell/TabBar';
import DesktopShell from '@/app/shell/DesktopShell';
import ChatSheet from '@/features/assistant/components/ChatSheet';
import RoutinesScreen from '@/features/routines/screens/RoutinesScreen';
import HabitsScreen from '@/features/habits/screens/HabitsScreen';
import HabitDetailScreen from '@/features/habits/screens/HabitDetailScreen';
import NotesScreen from '@/features/notes/screens/NotesScreen';
import NoteDetailScreen from '@/features/notes/screens/NoteDetailScreen';
import CalendarScreen from '@/features/calendar/screens/CalendarScreen';
import ConfigScreen from '@/features/config/screens/ConfigScreen';

export default function App() {
  return (
    <div className="app-shell">
      <DesktopShell />
      <Routes>
        <Route path="/" element={<RoutinesScreen />} />
        <Route path="/habitos" element={<HabitsScreen />} />
        <Route path="/habitos/:id" element={<HabitDetailScreen />} />
        <Route path="/notas" element={<NotesScreen />} />
        <Route path="/notas/:id" element={<NoteDetailScreen />} />
        <Route path="/calendario" element={<CalendarScreen />} />
        <Route path="/config" element={<ConfigScreen />} />
      </Routes>
      <ChatSheet />
      <TabBar />
    </div>
  );
}
