import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import TabIcon, { type TabName } from './TabIcon';
import { Back } from '@/shared/ui/icons';
import SettingsFlyout from '@/features/config/SettingsFlyout';

// Armazón de ESCRITORIO: barra lateral izquierda fija (estilo Notion/Linear).
// Solo se ve en >=768px (CSS). En móvil queda oculta y manda el <TabBar/>.
// Se puede COLAPSAR (solo íconos) / DESPLEGAR (íconos + texto); se recuerda.
// "Ajustes" ya NO navega a una pantalla: abre un MENÚ FLOTANTE cuyos ítems abren
// modales (Perfil/Tema/…) o la página legal completa (privacidad/términos/…).

const NAV = [
  { to: '/', labelKey: 'tabs.tabbar.rutinas', tab: 'rutinas' as TabName, end: true },
  { to: '/habitos', labelKey: 'tabs.tabbar.habitos', tab: 'habitos' as TabName, end: false },
  { to: '/notas', labelKey: 'tabs.tabbar.notas', tab: 'notas' as TabName, end: false },
  { to: '/ligas', labelKey: 'tabs.tabbar.ligas', tab: 'ligas' as TabName, end: false },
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
  const { t } = useTranslation();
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
      aria-label={t('general.nav.principal')}
    >
      <div className="dsk-top">
        <div className="dsk-brand">
          <img src="/logo.png" alt="" width={40} height={40} />
          <span>Recallyah</span>
        </div>
        <button
          className="dsk-toggle"
          onClick={toggle}
          aria-label={collapsed ? t('general.nav.desplegarA11y') : t('general.nav.colapsarA11y')}
          aria-expanded={!collapsed}
          title={collapsed ? t('general.nav.desplegar') : t('general.nav.colapsar')}
        >
          <Back className="dsk-chevron" />
        </button>
      </div>

      <nav className="dsk-links" aria-label={t('general.nav.secciones')}>
        {NAV.map(({ to, labelKey, tab, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={t(labelKey)}
            className={({ isActive }) => `dsk-link ${isActive ? 'active' : ''}`}
          >
            {({ isActive }) => (
              <>
                <TabIcon name={tab} active={isActive} className="dsk-ico" />
                <span className="dsk-label">{t(labelKey)}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="dsk-settings" ref={settingsRef}>
        <button
          type="button"
          title={t('tabs.tabbar.ajustes')}
          className={`dsk-link dsk-link--bottom ${menuOpen ? 'active' : ''}`}
          onClick={() => setMenuOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
        >
          <TabIcon name="ajustes" active={menuOpen} className="dsk-ico" />
          <span className="dsk-label">{t('tabs.tabbar.ajustes')}</span>
        </button>
        <SettingsFlyout menuOpen={menuOpen} onCloseMenu={() => setMenuOpen(false)} />
      </div>
    </aside>
  );
}
