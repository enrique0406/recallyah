import { useTranslation } from 'react-i18next';
import { Trophy } from '@/shared/ui/icons';

// Ligas en la web. La versión de la app compite por tiempo salvado, pero el
// documento de Oscar las rediseña (Parte 5: por XP, de lunes a domingo, con
// retos entre amigos). Se construyen directamente en su versión nueva, en la app
// y en la web a la vez; mientras tanto la pestaña existe y lo avisa.
export default function LigasScreen() {
  const { t } = useTranslation();
  return (
    <div className="screen">
      <header className="screen-header">
        <div className="screen-title">{t('tabs.tabbar.ligas')}</div>
        <div className="screen-sub">{t('general.ligas.subtitulo')}</div>
      </header>
      <div className="empty ligas-soon">
        <Trophy size={40} />
        <div className="empty-lead">{t('general.ligas.muyPronto')}</div>
        <div className="empty-sub">{t('general.ligas.muyProntoTexto')}</div>
      </div>
    </div>
  );
}
