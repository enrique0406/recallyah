import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Calendar, IconHabits, IconNotes, IconRoutines, Settings, Back } from '@/shared/ui/icons';

// Armazón de ESCRITORIO: barra lateral izquierda fija (estilo Notion/Linear).
// Solo se ve en >=768px (CSS). En móvil queda oculta y manda el <TabBar/>.
// Se puede COLAPSAR (solo íconos) / DESPLEGAR (íconos + texto); se recuerda.

const NAV = [
  { to: '/', label: 'Rutinas', Icon: IconRoutines, end: true },
  { to: '/habitos', label: 'Hábitos', Icon: IconHabits, end: false },
  { to: '/notas', label: 'Notas', Icon: IconNotes, end: false },
  { to: '/calendario', label: 'Calendario', Icon: Calendar, end: false },
];

const KEY = 'recallyah:sidebar';

function initialCollapsed(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v) return v === 'collapsed';
  } catch {
    /* ignore */
  }
  // Por defecto: desplegado en escritorio amplio, colapsado en tablet.
  return typeof window !== 'undefined' && window.innerWidth < 1100;
}

export default function DesktopShell() {
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  const toggle = () =>
    setCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem(KEY, next ? 'collapsed' : 'expanded');
      } catch {
        /* ignore */
      }
      return next;
    });

  return (
    <aside
      className={`dsk-nav ${collapsed ? 'is-collapsed' : 'is-expanded'}`}
      aria-label="Navegación principal"
    >
      <div className="dsk-top">
        <div className="dsk-brand">
          <img src="/logo.png" alt="" width={28} height={28} />
          <span>Recallyah</span>
        </div>
        <button
          className="dsk-toggle"
          onClick={toggle}
          aria-label={collapsed ? 'Desplegar barra lateral' : 'Colapsar barra lateral'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Desplegar' : 'Colapsar'}
        >
          <Back className="dsk-chevron" />
        </button>
      </div>

      <nav className="dsk-links" aria-label="Secciones">
        {NAV.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={label}
            className={({ isActive }) => `dsk-link ${isActive ? 'active' : ''}`}
          >
            <Icon className="dsk-ico" aria-hidden />
            <span className="dsk-label">{label}</span>
          </NavLink>
        ))}
      </nav>

      <NavLink
        to="/config"
        title="Ajustes"
        className={({ isActive }) => `dsk-link dsk-link--bottom ${isActive ? 'active' : ''}`}
      >
        <Settings className="dsk-ico" aria-hidden />
        <span className="dsk-label">Ajustes</span>
      </NavLink>
    </aside>
  );
}
