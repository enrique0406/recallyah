import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n/appI18n';
import { resetPassword } from '@/data/auth';
import { ApiError } from '@/data/http';
import './auth.css';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError || err instanceof Error) return err.message;
  return i18n.t('auth.errores.sinConexion');
}

// Página del enlace del correo: /restablecer-contrasena?token=…
// Lee el token, pide la nueva contraseña y hace POST /api/auth/reset-password.
export default function ResetPasswordScreen() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');

  // Ya cambió la contraseña: llevarlo DIRECTO a entrar (Oscar). En el celular se
  // abre la app en el login; en la compu, el formulario de entrar de la web (en
  // el deploy solo-landing no existe /auth, ahí queda el botón al landing).
  const enCelular = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const irAEntrar = () => {
    if (enCelular) window.location.href = 'recallyah://login';
    else navigate(import.meta.env.VITE_WAITLIST_ONLY === 'true' ? '/' : '/auth');
  };
  useEffect(() => {
    if (state !== 'done' || !enCelular) return;
    const id = setTimeout(() => { window.location.href = 'recallyah://login'; }, 1200);
    return () => clearTimeout(id);
  }, [state, enCelular]);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError(t('auth.errores.contrasenaCorta'));
      return;
    }
    if (password !== confirm) {
      setError(t('general.auth.noCoinciden'));
      return;
    }
    setState('loading');
    try {
      await resetPassword(token, password);
      setState('done');
    } catch (err) {
      setError(errorMessage(err));
      setState('idle');
    }
  };

  return (
    <main className="token-page">
      <section className="token-card">
        <div className="auth-brand">
          <img src="/logo.png" alt="" />
          <span>Recallyah</span>
        </div>

        {!token ? (
          <>
            <h1 className="auth-title">{t('general.auth.enlaceInvalido')}</h1>
            <p className="auth-subtitle">{t('general.auth.enlaceInvalidoTexto')}</p>
            {/* `/` → login en la app completa; landing en el deploy waitlist. */}
            <button className="token-link-btn" onClick={() => navigate('/')}>
              {t('general.auth.volverARecallyah')}
            </button>
          </>
        ) : state === 'done' ? (
          <>
            <div className="token-icon">✅</div>
            <h1 className="auth-title">{t('general.auth.contrasenaActualizada')}</h1>
            <p className="auth-subtitle">{t('general.auth.yaPuedeEntrar')}</p>
            <button className="token-link-btn" onClick={irAEntrar}>
              {t('general.auth.volverARecallyah')}
            </button>
          </>
        ) : (
          <>
            <h1 className="auth-title">{t('auth.cambiarContrasena.nueva')}</h1>
            <p className="auth-subtitle">{t('general.auth.elegirNueva')}</p>
            <form className="auth-form" onSubmit={submit}>
              <label className="auth-label" htmlFor="rp-pass">
                {t('auth.cambiarContrasena.nueva')}
              </label>
              <input
                id="rp-pass"
                className="auth-input"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <label className="auth-label" htmlFor="rp-confirm">
                {t('auth.cambiarContrasena.repetirNueva')}
              </label>
              <input
                id="rp-confirm"
                className="auth-input"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
              {error ? <p className="auth-error">{error}</p> : null}
              <button className="auth-submit" type="submit" disabled={state === 'loading'}>
                {state === 'loading' ? t('general.auth.guardando') : t('general.auth.restablecer')}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
