import { useNavigate } from 'react-router-dom';
import { Back, Shield } from '@/shared/ui/icons';
import { useLanguage } from '@/i18n/LanguageContext';
import LanguageSwitcher from '@/i18n/LanguageSwitcher';
import { getLegalDocs } from '../content';
import LegalDoc from '../LegalDoc';

export default function PrivacyScreen() {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const { privacidad } = getLegalDocs(lang);

  return (
    <div className="screen">
      <div className="nrme-bar">
        <button className="nrme-iconbtn" onClick={() => navigate(-1)} aria-label="Volver">
          <Back />
        </button>
        <LanguageSwitcher variant="light" />
      </div>
      <header className="screen-header" style={{ paddingTop: 0 }}>
        <div className="screen-title">
          <Shield size={20} style={{ verticalAlign: '-3px', marginRight: 8 }} />
          {privacidad.titulo}
        </div>
      </header>

      <LegalDoc doc="privacidad" />
    </div>
  );
}
