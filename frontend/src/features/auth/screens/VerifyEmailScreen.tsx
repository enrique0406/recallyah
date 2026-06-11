import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { verifyEmailToken } from '@/data/auth';
import { ApiError } from '@/data/http';
import './auth.css';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError || err instanceof Error) return err.message;
  return 'No se pudo conectar. Probá de nuevo.';
}

// Página del enlace del correo: /verificar-correo?token=…
// Al cargar, hace POST /api/auth/verify-email y muestra el resultado.
export default function VerifyEmailScreen() {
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
      setError('El enlace no es válido o está incompleto.');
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
            <h1 className="auth-title">Verificando…</h1>
            <p className="auth-subtitle">Un momento, estamos confirmando tu correo.</p>
          </>
        )}
        {state === 'done' && (
          <>
            <div className="token-icon">✅</div>
            <h1 className="auth-title">Correo verificado</h1>
            <p className="auth-subtitle">¡Listo! Tu correo quedó confirmado.</p>
            <button className="token-link-btn" onClick={() => navigate('/')}>
              Ir a Recallyah
            </button>
          </>
        )}
        {state === 'error' && (
          <>
            <div className="token-icon">⚠️</div>
            <h1 className="auth-title">No se pudo verificar</h1>
            <p className="auth-subtitle">{error}</p>
            <button className="token-link-btn" onClick={() => navigate('/')}>
              Ir a Recallyah
            </button>
          </>
        )}
      </section>
    </main>
  );
}
