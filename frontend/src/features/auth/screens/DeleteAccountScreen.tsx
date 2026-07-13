import { useState, type FormEvent } from 'react';
import { signInEmail, deleteAccount } from '@/data/auth';
import { ApiError } from '@/data/http';
import './auth.css';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError || err instanceof Error) return err.message;
  return 'No se pudo conectar. Probá de nuevo.';
}

// Página PÚBLICA de borrado de cuenta: /borrar-cuenta
// Google Play (Data Safety) exige una URL donde cualquiera pueda pedir el borrado
// SIN instalar la app. Por eso vive fuera del gating de sesión.
//
// Identidad: se pide correo y contraseña y se inicia sesión ahí mismo, porque
// `DELETE /auth/account` exige estar autenticado — y así el borrado es inmediato,
// sin cola de tickets ni intervención manual. Sin la verificación, cualquiera
// podría borrar la cuenta de otro escribiendo su correo.
export default function DeleteAccountScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setState('loading');
    try {
      // Login y borrado en el mismo paso: si el usuario abandona a mitad, no le
      // dejamos una sesión abierta en un navegador que quizá no es suyo.
      await signInEmail(email.trim(), password);
      await deleteAccount();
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

        {state === 'done' ? (
          <>
            <div className="token-icon">🗑️</div>
            <h1 className="auth-title">Cuenta eliminada</h1>
            <p className="auth-subtitle">
              Tu cuenta y todo su contenido se borraron de forma permanente de nuestros servidores.
              Si tenés la app instalada, podés desinstalarla: ya no queda nada asociado a vos.
            </p>
          </>
        ) : (
          <>
            <h1 className="auth-title">Eliminar tu cuenta</h1>
            <p className="auth-subtitle">
              Ingresá tus datos para confirmar que sos vos. El borrado es inmediato e irreversible.
            </p>

            <div className="legal" style={{ textAlign: 'left' }}>
              <p>
                <strong>Qué se borra:</strong> tu cuenta, tus rutinas, hábitos, notas, etiquetas,
                historial de completados, puntos, racha y tus recordatorios. Todo, de forma
                permanente.
              </p>
              <p>
                <strong>Qué se conserva:</strong> nada. No guardamos copias de respaldo de cuentas
                eliminadas.
              </p>
            </div>

            <form className="auth-form" onSubmit={submit}>
              <label className="auth-label" htmlFor="da-email">
                Correo
              </label>
              <input
                id="da-email"
                className="auth-input"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <label className="auth-label" htmlFor="da-pass">
                Contraseña
              </label>
              <input
                id="da-pass"
                className="auth-input"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <label className="auth-label" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={understood}
                  onChange={(e) => setUnderstood(e.target.checked)}
                />
                Entiendo que se borra todo y que no se puede recuperar.
              </label>

              {error ? <p className="auth-error">{error}</p> : null}

              <button
                className="auth-submit"
                type="submit"
                disabled={state === 'loading' || !understood}
              >
                {state === 'loading' ? 'Eliminando…' : 'Eliminar mi cuenta'}
              </button>
            </form>

            <p className="legal-meta">
              ¿No podés entrar a tu cuenta? Escribinos a{' '}
              <a href="mailto:recalliaofficial@gmail.com">recalliaofficial@gmail.com</a> desde el
              correo de la cuenta y la eliminamos por vos.
            </p>
          </>
        )}
      </section>
    </main>
  );
}
