import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  requestPasswordReset,
  signInEmail,
  signInGoogle,
  signUpEmail,
  type AuthUser,
} from '@/data/auth';
import {
  GOOGLE_CLIENT_ID,
  loadGoogleIdentity,
  type GoogleCredentialResponse,
} from '@/data/googleAuth';
import { ApiError } from '@/data/http';
import { useTurnstile } from '@/shared/ui/useTurnstile';
import authVideo from '@/assets/authVideo/auth.mp4';
import './auth.css';

type Mode = 'login' | 'signup';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError || err instanceof Error) return err.message;
  return 'No se pudo conectar. Probá de nuevo.';
}

// Pantalla de autenticación nativa: email + contraseña contra nuestro backend y
// Google vía Google Identity Services (el backend verifica el ID token).
// Términos solo al registrarse.
export default function AuthScreen({ onAuthed }: { onAuthed: (u: AuthUser) => void }) {
  // La landing enlaza a /auth?mode=signup para abrir directo la pestaña de registro.
  const [params] = useSearchParams();
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'signup' ? 'signup' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Turnstile: solo al registrarse (el login no crea cuenta ni manda correos, y
  // Google ya va verificado). Inerte si no hay site key configurada.
  const captcha = useTurnstile(mode === 'signup');

  const googleBtnRef = useRef<HTMLDivElement>(null);
  // El callback de Google se dispara fuera de React; estos refs leen el estado
  // vigente (modo y aceptación de términos) sin recrear la inicialización.
  const modeRef = useRef(mode);
  const termsRef = useRef(acceptedTerms);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    termsRef.current = acceptedTerms;
  }, [acceptedTerms]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
  };

  // Inicializa Google Identity y renderiza su botón oficial.
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;

    const onCredential = (res: GoogleCredentialResponse) => {
      if (modeRef.current === 'signup' && !termsRef.current) {
        setError('Tenés que aceptar los términos y la privacidad para registrarte.');
        return;
      }
      setError('');
      setLoading(true);
      signInGoogle(res.credential)
        .then((u) => onAuthed(u))
        .catch((err) => {
          setError(errorMessage(err));
          setLoading(false);
        });
    };

    void loadGoogleIdentity()
      .then((id) => {
        if (cancelled || !googleBtnRef.current) return;
        id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: onCredential });
        id.renderButton(googleBtnRef.current, {
          theme: 'outline',
          size: 'large',
          width: 320,
          text: 'continue_with',
          shape: 'pill',
        });
      })
      .catch(() => {
        if (!cancelled) setError('No se pudo cargar el inicio con Google.');
      });

    return () => {
      cancelled = true;
    };
  }, [onAuthed]);

  async function submitEmail(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (mode === 'signup' && !acceptedTerms) {
      setError('Tenés que aceptar los términos y la privacidad para registrarte.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Completá correo y contraseña.');
      return;
    }
    if (mode === 'signup' && captcha.required && !captcha.token) {
      setError('Completá la verificación anti-bot para registrarte.');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'login') {
        const u = await signInEmail(email.trim(), password);
        onAuthed(u);
      } else {
        const name =
          [firstName, lastName].map((s) => s.trim()).filter(Boolean).join(' ') || undefined;
        const u = await signUpEmail(email.trim(), password, name, captcha.token);
        onAuthed(u);
      }
    } catch (err) {
      captcha.reset(); // el token es de un solo uso; pedí uno nuevo
      setError(errorMessage(err));
      setLoading(false);
    }
  }

  return (
    <main className="auth-page" aria-label="Inicio de sesión">
      <section className="auth-shell">
        <aside className="auth-visual" aria-hidden="true">
          <video
            src={authVideo}
            className="auth-visual__media"
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
          />
        </aside>

        <section className="auth-card">
          <div className="auth-brand">
            <img src="/logo.png" alt="" />
            <span>Recallyah</span>
          </div>

          <h1 className="auth-title">
            {mode === 'signup' ? 'Creá tu cuenta' : 'Entrá a tu cuenta'}
          </h1>
          <p className="auth-subtitle">Rutinas, hábitos y notas. Sin fricción.</p>

          <div className="auth-switch" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-switch__btn${mode === 'login' ? ' is-active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={`auth-switch__btn${mode === 'signup' ? ' is-active' : ''}`}
              onClick={() => switchMode('signup')}
            >
              Crear cuenta
            </button>
          </div>

          {/* Términos: SOLO al registrarse. */}
          {mode === 'signup' && (
            <label className="auth-terms">
              <input
                type="checkbox"
                className="auth-terms__checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
              />
              <span className="auth-terms__text">
                Acepto los{' '}
                <button
                  type="button"
                  className="auth-terms__link"
                  onClick={() => setShowPolicy(true)}
                >
                  términos
                </button>{' '}
                y la{' '}
                <button
                  type="button"
                  className="auth-terms__link"
                  onClick={() => setShowPolicy(true)}
                >
                  política de privacidad
                </button>
                .
              </span>
            </label>
          )}

          {GOOGLE_CLIENT_ID && (
            <>
              <div className="auth-oauth">
                <div ref={googleBtnRef} className="auth-oauth__google" />
              </div>
              <div className="auth-divider">o con tu correo</div>
            </>
          )}

          <form className="auth-form" onSubmit={submitEmail}>
            {mode === 'signup' && (
              <>
                <label className="auth-label" htmlFor="auth-firstName">
                  Nombre
                </label>
                <input
                  id="auth-firstName"
                  className="auth-input"
                  type="text"
                  autoComplete="given-name"
                  placeholder="Tu nombre"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
                <label className="auth-label" htmlFor="auth-lastName">
                  Apellido
                </label>
                <input
                  id="auth-lastName"
                  className="auth-input"
                  type="text"
                  autoComplete="family-name"
                  placeholder="Tu apellido (opcional)"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </>
            )}

            <label className="auth-label" htmlFor="auth-email">
              Correo
            </label>
            <input
              id="auth-email"
              className="auth-input"
              type="email"
              autoComplete="email"
              placeholder="vos@correo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <label className="auth-label" htmlFor="auth-password">
              Contraseña
            </label>
            <input
              id="auth-password"
              className="auth-input"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            {captcha.widget}

            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? 'Procesando…' : mode === 'signup' ? 'Crear cuenta' : 'Entrar'}
            </button>

            {mode === 'login' && (
              <button
                type="button"
                className="auth-forgot-link"
                onClick={() => setShowForgot(true)}
              >
                ¿Olvidaste tu contraseña?
              </button>
            )}
          </form>

          {error ? <p className="auth-error">{error}</p> : null}
        </section>
      </section>

      {showPolicy && <PolicyModal onClose={() => setShowPolicy(false)} />}
      {showForgot && <ForgotPasswordModal onClose={() => setShowForgot(false)} />}
    </main>
  );
}

// Modal de "¿Olvidaste tu contraseña?": pide el correo y dispara el envío del
// enlace (POST /api/auth/forgot-password). El backend responde igual exista o
// no la cuenta, así que siempre mostramos el mismo mensaje de éxito.
function ForgotPasswordModal({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const [error, setError] = useState('');
  const captcha = useTurnstile(true);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Ingresá tu correo.');
      return;
    }
    if (captcha.required && !captcha.token) {
      setError('Completá la verificación anti-bot.');
      return;
    }
    setState('loading');
    try {
      await requestPasswordReset(email.trim(), captcha.token);
      setState('done');
    } catch (err) {
      captcha.reset();
      setError(errorMessage(err));
      setState('idle');
    }
  }

  return (
    <div className="auth-policy-modal" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="auth-policy-modal__shell" onClick={(e) => e.stopPropagation()}>
        <header className="auth-policy-modal__header">
          <h2 className="auth-policy-modal__title">Restablecer contraseña</h2>
          <button
            type="button"
            className="auth-policy-modal__close"
            onClick={onClose}
            aria-label="Cerrar"
          >
            ✕
          </button>
        </header>
        <div className="auth-policy-modal__body">
          {state === 'done' ? (
            <p className="auth-subtitle" style={{ margin: 0 }}>
              Si hay una cuenta con ese correo, te enviamos un enlace para restablecer la
              contraseña. Revisá tu bandeja de entrada (y la carpeta de spam).
            </p>
          ) : (
            <form className="auth-form" onSubmit={submit} style={{ marginTop: 0 }}>
              <p className="auth-subtitle" style={{ margin: '0 0 4px' }}>
                Ingresá tu correo y te enviamos un enlace para elegir una nueva.
              </p>
              <label className="auth-label" htmlFor="fp-email">
                Correo
              </label>
              <input
                id="fp-email"
                className="auth-input"
                type="email"
                autoComplete="email"
                placeholder="vos@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {captcha.widget}
              {error ? <p className="auth-error">{error}</p> : null}
              <button className="auth-submit" type="submit" disabled={state === 'loading'}>
                {state === 'loading' ? 'Enviando…' : 'Enviar enlace'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function PolicyModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="auth-policy-modal" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="auth-policy-modal__shell" onClick={(e) => e.stopPropagation()}>
        <header className="auth-policy-modal__header">
          <h2 className="auth-policy-modal__title">Términos y privacidad</h2>
          <button
            type="button"
            className="auth-policy-modal__close"
            onClick={onClose}
            aria-label="Cerrar"
          >
            ✕
          </button>
        </header>
        <div className="auth-policy-modal__body">
          <h3 className="auth-policy-modal__section-title">Privacidad</h3>
          <div className="auth-policy-modal__card">
            <h4>Tus datos</h4>
            <p>
              Guardamos tus rutinas, hábitos y notas en tu cuenta para sincronizarlas entre
              dispositivos. No vendemos ni compartimos tu información con terceros.
            </p>
          </div>
          <div className="auth-policy-modal__card">
            <h4>Almacenamiento</h4>
            <p>
              Tu información se guarda en tu cuenta en el servidor. Recallyah necesita conexión a
              internet para funcionar.
            </p>
          </div>
          <h3 className="auth-policy-modal__section-title">Términos de uso</h3>
          <div className="auth-policy-modal__card">
            <h4>Cuenta</h4>
            <p>
              Sos responsable de tu cuenta y del contenido que creás. Recallyah es una herramienta
              personal de organización, sin garantías.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
