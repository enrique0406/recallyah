import { NavLink } from 'react-router-dom';
import { Calendar, IconHabits, IconNotes, IconRoutines, Settings } from '@/shared/ui/icons';

// Navegación. Íconos alineados al SidebarLeft del proyecto anterior (Recallia).
// En móvil es tab bar inferior; en tablet/escritorio se convierte en barra lateral.
const TABS = [
  { to: '/', label: 'Rutinas', Icon: IconRoutines, end: true },
  { to: '/habitos', label: 'Hábitos', Icon: IconHabits, end: false },
  { to: '/notas', label: 'Notas', Icon: IconNotes, end: false },
  { to: '/calendario', label: 'Calendario', Icon: Calendar, end: false },
];

export default function TabBar() {
  return (
    <nav className="tabbar">
      <div className="tabbar-brand">
        <img src="/logo.png" alt="Recallyah" width={30} height={30} />
        <span>Recallyah</span>
      </div>
      {TABS.map(({ to, label, Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>
          <Icon className="tab-ico" />
          {label}
        </NavLink>
      ))}
      <NavLink
        to="/config"
        className={({ isActive }) => `tab tab-settings ${isActive ? 'active' : ''}`}
      >
        <Settings className="tab-ico" />
        Ajustes
      </NavLink>
    </nav>
  );
}
