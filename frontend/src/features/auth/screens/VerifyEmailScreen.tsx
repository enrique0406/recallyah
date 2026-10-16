import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n/appI18n';
import { verifyEmailToken } from '@/data/auth';
import { ApiError } from '@/data/http';
import './auth.css';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError || err instanceof Error) return err.message;
  return i18n.t('auth.errores.sinConexion');
}

// Página del enlace del correo: /verificar-correo?token=…
// Al cargar, hace POST /api/auth/verify-email y muestra el resultado.
export default function VerifyEmailScreen() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();

  const [state, setState] = useState<'loading' | 'done' | 'error'>('loading');
  const [error, setError] = useState('');
  const ran = useRef(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    // Evita el doble POST del StrictMode en desarrollo.
    if (ran.current) return;
    ran.current = true;
    if (!token) {
      setState('error');
      setError(i18n.t('general.auth.enlaceIncompleto'));
      return;
    }
    verifyEmailToken(token)
      .then(() => setState('done'))
      .catch((err) => {
        setState('error');
        setError(errorMessage(err));
      });
  }, [token]);
  /* eslint-enable react-hooks/set-state-in-effect */

  return (
    <main className="token-page">
      <section className="token-card">
        <div className="auth-brand">
          <img src="/logo.png" alt="" />
          <span>Recallyah</span>
        </div>

        {state === 'loading' && (
          <>
            <h1 className="auth-title">{t('general.auth.verificando')}</h1>
            <p className="auth-subtitle">{t('general.auth.verificandoTexto')}</p>
          </>
        )}
        {state === 'done' && (
          <>
            <div className="token-icon">✅</div>
            <h1 className="auth-title">{t('general.auth.correoVerificado')}</h1>
            <p className="auth-subtitle">{t('general.auth.correoVerificadoTexto')}</p>
            <button className="token-link-btn" onClick={() => navigate('/')}>
              {t('general.auth.irARecallyah')}
            </button>
          </>
        )}
        {state === 'error' && (
          <>
            <div className="token-icon">⚠️</div>
            <h1 className="auth-title">{t('general.auth.noSeVerifico')}</h1>
            <p className="auth-subtitle">{error}</p>
            <button className="token-link-btn" onClick={() => navigate('/')}>
              {t('general.auth.irARecallyah')}
            </button>
          </>
        )}
      </section>
    </main>
  );
}
