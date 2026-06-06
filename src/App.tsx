import { Route, Routes } from 'react-router-dom';
import TabBar from './components/TabBar';
import DesktopShell from './components/DesktopShell';
import ChatSheet from './components/ChatSheet';
import RoutinesScreen from './screens/RoutinesScreen';
import HabitsScreen from './screens/HabitsScreen';
import HabitDetailScreen from './screens/HabitDetailScreen';
import NotesScreen from './screens/NotesScreen';
import NoteDetailScreen from './screens/NoteDetailScreen';
import CalendarScreen from './screens/CalendarScreen';
import ConfigScreen from './screens/ConfigScreen';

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
