import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import TabIcon, { type TabName } from './TabIcon';

// Navegación con los íconos de Oscar (TabIcon: activo a color, el resto gris).
// En móvil es tab bar inferior; en tablet/escritorio se convierte en barra lateral.
// Igual que la app: Rutinas · Hábitos · Notas · Ligas · Ajustes. El Calendario
// salió de la barra (en la app se abre desde los widgets); su ruta sigue viva.
const TABS = [
  { to: '/', labelKey: 'tabs.tabbar.rutinas', tab: 'rutinas' as TabName, end: true },
  { to: '/habitos', labelKey: 'tabs.tabbar.habitos', tab: 'habitos' as TabName, end: false },
  { to: '/notas', labelKey: 'tabs.tabbar.notas', tab: 'notas' as TabName, end: false },
  { to: '/ligas', labelKey: 'tabs.tabbar.ligas', tab: 'ligas' as TabName, end: false },
];

export default function TabBar() {
  const { t } = useTranslation();
  return (
    <nav className="tabbar">
      <div className="tabbar-brand">
        <img src="/logo.png" alt="Recallyah" width={40} height={40} />
        <span>Recallyah</span>
      </div>
      {TABS.map(({ to, labelKey, tab, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>
          {({ isActive }) => (
            <>
              <TabIcon name={tab} active={isActive} className="tab-ico" />
              {t(labelKey)}
            </>
          )}
        </NavLink>
      ))}
      <NavLink
        to="/config"
        className={({ isActive }) => `tab tab-settings ${isActive ? 'active' : ''}`}
      >
        {({ isActive }) => (
          <>
            <TabIcon name="ajustes" active={isActive} className="tab-ico" />
            {t('tabs.tabbar.ajustes')}
          </>
        )}
      </NavLink>
    </nav>
  );
}
