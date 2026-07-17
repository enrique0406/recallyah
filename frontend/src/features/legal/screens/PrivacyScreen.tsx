import { useNavigate } from 'react-router-dom';
import { Back, Shield } from '@/shared/ui/icons';
import { PRIVACIDAD } from '../content';
import LegalDoc from '../LegalDoc';

export default function PrivacyScreen() {
  const navigate = useNavigate();

  return (
    <div className="screen">
      <div className="nrme-bar">
        <button className="nrme-iconbtn" onClick={() => navigate(-1)} aria-label="Volver">
          <Back />
        </button>
      </div>
      <header className="screen-header" style={{ paddingTop: 0 }}>
        <div className="screen-title">
          <Shield size={20} style={{ verticalAlign: '-3px', marginRight: 8 }} />
          {PRIVACIDAD.titulo}
        </div>
      </header>

      <LegalDoc doc="privacidad" />
    </div>
  );
}
