import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Back, ChevronRight } from '@/shared/ui/icons';
import { MODAL_SECTIONS, LEGAL_SECTIONS } from '@/features/config/settings';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';

// Pantalla de Configuración SOLO para móvil/tablet (secciones apiladas). En
// escritorio Ajustes vive en el menú flotante del sidebar, así que esta ruta
// redirige al inicio si se llega por URL en pantalla grande.
export default function ConfigScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 1024px)');

  useEffect(() => {
    if (isDesktop) navigate('/', { replace: true });
  }, [isDesktop, navigate]);
  if (isDesktop) return null;

  return (
    <div className="screen cfg-screen">
      <div className="nrme-bar">
        <button className="nrme-iconbtn" onClick={() => navigate(-1)} aria-label={t('common.volver')}>
          <Back />
        </button>
      </div>
      <header className="screen-header" style={{ paddingTop: 0 }}>
        <div className="screen-title">{t('ajustes.titulo')}</div>
      </header>

      <div className="cfg-grid">
        {MODAL_SECTIONS.map(({ key, labelKey, Component, mobileHeading }) => (
          <div className="section" key={key}>
            {mobileHeading && <h4>{t(labelKey)}</h4>}
            <Component />
          </div>
        ))}

        <div className="section">
          <h4>{t('general.ajustes.politicas')}</h4>
          {LEGAL_SECTIONS.map(({ key, labelKey, Icon, to }) => (
            <button key={key} className="cfg-link" onClick={() => navigate(to)}>
              <Icon size={16} />
              <span>{t(labelKey)}</span>
              <ChevronRight size={16} className="cfg-link__chev" />
            </button>
          ))}
          <p className="cfg-text cfg-muted">{t('general.ajustes.version', { version: '1.0' })}</p>
        </div>
      </div>
    </div>
  );
}
