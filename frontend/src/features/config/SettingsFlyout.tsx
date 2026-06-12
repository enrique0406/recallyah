import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '@/shared/ui/Modal';
import { ChevronRight } from '@/shared/ui/icons';
import { MODAL_SECTIONS, LEGAL_SECTIONS } from './settings';

// Menú flotante de Ajustes (escritorio). Los ítems normales abren un modal al
// frente; los legales (privacidad/términos/reembolsos) navegan a su página
// completa. El estado del modal vive acá para sobrevivir al cierre del menú.
export default function SettingsFlyout({
  menuOpen,
  onCloseMenu,
}: {
  menuOpen: boolean;
  onCloseMenu: () => void;
}) {
  const navigate = useNavigate();
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const active = MODAL_SECTIONS.find((s) => s.key === activeKey) ?? null;

  return (
    <>
      {menuOpen && (
        <div className="dsk-flyout" role="menu" aria-label="Ajustes">
          {MODAL_SECTIONS.map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              role="menuitem"
              className="dsk-flyout__item"
              onClick={() => {
                setActiveKey(key);
                onCloseMenu();
              }}
            >
              <Icon size={18} className="dsk-flyout__ico" />
              <span className="dsk-flyout__label">{label}</span>
            </button>
          ))}

          <div className="dsk-flyout__sep" />

          {LEGAL_SECTIONS.map(({ key, label, Icon, to }) => (
            <button
              key={key}
              type="button"
              role="menuitem"
              className="dsk-flyout__item"
              onClick={() => {
                onCloseMenu();
                navigate(to);
              }}
            >
              <Icon size={18} className="dsk-flyout__ico" />
              <span className="dsk-flyout__label">{label}</span>
              <ChevronRight size={16} className="dsk-flyout__chev" />
            </button>
          ))}
        </div>
      )}

      {active && (
        <Modal title={active.label} onClose={() => setActiveKey(null)}>
          <active.Component />
        </Modal>
      )}
    </>
  );
}
