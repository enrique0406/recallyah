import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { resetPassword } from '@/data/auth';
import { ApiError } from '@/data/http';
import './auth.css';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError || err instanceof Error) return err.message;
  return 'No se pudo conectar. Probá de nuevo.';
}

// Página del enlace del correo: /restablecer-contrasena?token=…
// Lee el token, pide la nueva contraseña y hace POST /api/auth/reset-password.
export default function ResetPasswordScreen() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password !== confirm) {
      setError('Las contraseñas no coinciden.');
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
            <h1 className="auth-title">Enlace inválido</h1>
            <p className="auth-subtitle">
              Este enlace no es válido o está incompleto. Pedí uno nuevo desde
              “¿Olvidaste tu contraseña?”.
            </p>
            {/* `/` → login en la app completa; landing en el deploy waitlist. */}
            <button className="token-link-btn" onClick={() => navigate('/')}>
              Volver a Recallyah
            </button>
          </>
        ) : state === 'done' ? (
          <>
            <div className="token-icon">✅</div>
            <h1 className="auth-title">Contraseña actualizada</h1>
            <p className="auth-subtitle">
              Ya podés iniciar sesión en la app con tu nueva contraseña.
            </p>
            <button className="token-link-btn" onClick={() => navigate('/')}>
              Volver a Recallyah
            </button>
          </>
        ) : (
          <>
            <h1 className="auth-title">Nueva contraseña</h1>
            <p className="auth-subtitle">Elegí una contraseña nueva para tu cuenta.</p>
            <form className="auth-form" onSubmit={submit}>
              <label className="auth-label" htmlFor="rp-pass">
                Nueva contraseña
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
                Repetir contraseña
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
                {state === 'loading' ? 'Guardando…' : 'Restablecer contraseña'}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
