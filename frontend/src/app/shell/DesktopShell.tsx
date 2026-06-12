import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Calendar, IconHabits, IconNotes, IconRoutines, Settings, Back } from '@/shared/ui/icons';
import SettingsFlyout from '@/features/config/SettingsFlyout';

// Armazón de ESCRITORIO: barra lateral izquierda fija (estilo Notion/Linear).
// Solo se ve en >=768px (CSS). En móvil queda oculta y manda el <TabBar/>.
// Se puede COLAPSAR (solo íconos) / DESPLEGAR (íconos + texto); se recuerda.
// "Ajustes" ya NO navega a una pantalla: abre un MENÚ FLOTANTE cuyos ítems abren
// modales (Perfil/Tema/…) o la página legal completa (privacidad/términos/…).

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
  // Por defecto COLAPSADO (solo íconos); el usuario puede desplegarlo y se
  // recuerda su preferencia.
  return true;
}

export default function DesktopShell() {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [menuOpen, setMenuOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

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

  // Cierra el menú flotante de Ajustes al hacer clic afuera o con Esc.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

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

      <div className="dsk-settings" ref={settingsRef}>
        <button
          type="button"
          title="Ajustes"
          className={`dsk-link dsk-link--bottom ${menuOpen ? 'active' : ''}`}
          onClick={() => setMenuOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
        >
          <Settings className="dsk-ico" aria-hidden />
          <span className="dsk-label">Ajustes</span>
        </button>
        <SettingsFlyout menuOpen={menuOpen} onCloseMenu={() => setMenuOpen(false)} />
      </div>
    </aside>
  );
}
