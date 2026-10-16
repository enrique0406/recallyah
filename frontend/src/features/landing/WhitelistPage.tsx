import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { joinWhitelist } from '@/data/whitelist';
import { useTurnstile } from '@/shared/ui/useTurnstile';
import heroGecko from '@/assets/landing/waitlist/hero-gecko-medalla.webp';
import './landing.css';

// Base "social" del contador (igual que el landing). El número asignado a quien
// reserva es el siguiente: BASE + 1.
const BASE_COUNT = 1247;
const fmt = (n: number) => n.toLocaleString('es-CR');

// Hábito que más cuesta mantener (selección ÚNICA, opcional).
const HABITS = [
  { id: 'ejercicio', label: 'Ejercicio' },
  { id: 'estudio', label: 'Estudio' },
  { id: 'sueño', label: 'Sueño' },
  { id: 'trabajo', label: 'Trabajo' },
  { id: 'otro', label: 'Otro' },
] as const;

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Manchas orgánicas de fondo (el cuerpo del propio gecko). Espejo del landing.
function Spots() {
  return (
    <div className="lpw-spots" aria-hidden="true">
      <svg style={{ top: '-3.75rem', left: '-5rem', width: '21.25rem' }} viewBox="0 0 200 200">
        <path
          fill="#C44563"
          d="M44.8,-57.2C58.2,-46.6,69.2,-32.7,73.4,-16.6C77.5,-0.6,74.9,17.6,66.3,31.8C57.8,46,43.4,56.2,27.5,62.7C11.6,69.2,-5.8,72,-22.1,67.6C-38.4,63.2,-53.5,51.6,-62.6,36.3C-71.7,21,-74.8,2,-70.9,-15C-67,-32,-56.1,-47,-42.2,-57.6C-28.3,-68.2,-11.4,-74.4,2.9,-77.9C17.2,-81.4,31.4,-67.8,44.8,-57.2Z"
          transform="translate(100 100)"
        />
      </svg>
      <svg style={{ bottom: '-7.5rem', left: '30%', width: '26.25rem' }} viewBox="0 0 200 200">
        <path
          fill="#C44563"
          d="M52.1,-63.9C66.4,-53.2,76.1,-35.6,78.6,-17.3C81.1,1,76.4,20,67,35.4C57.6,50.8,43.5,62.6,27.2,69.3C10.9,76,-7.6,77.6,-24.4,72.4C-41.2,67.2,-56.3,55.2,-65.4,39.6C-74.5,24,-77.6,4.8,-73.6,-12.3C-69.6,-29.4,-58.5,-44.4,-44.5,-55.2C-30.5,-66,-15.2,-72.6,2,-75C19.2,-77.4,37.8,-74.6,52.1,-63.9Z"
          transform="translate(100 100)"
        />
      </svg>
    </div>
  );
}

// Huevo de reserva con el número asignado (final del flujo).
function Egg({ eggNum }: { eggNum: string }) {
  return (
    <div className="lpw-reserved show" role="status">
      <div className="lpw-egg-wrap">
        <svg viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M60 8C30 8 10 56 10 92c0 32 22 50 50 50s50-18 50-50C110 56 90 8 60 8Z"
            fill="#FFF1DC"
            stroke="#8E2F4B"
            strokeWidth="5"
          />
          <circle cx="40" cy="58" r="9" fill="#EF5A78" />
          <circle cx="78" cy="44" r="6" fill="#53C3F1" />
          <circle cx="84" cy="92" r="10" fill="#EF5A78" />
          <circle cx="38" cy="104" r="6" fill="#53C3F1" />
          <text
            x="60"
            y="84"
            textAnchor="middle"
            fontFamily="Space Grotesk, monospace"
            fontWeight="700"
            fontSize="20"
            fill="#8E2F4B"
          >
            {eggNum}
          </text>
        </svg>
      </div>
      <h3>Tu mascota está en camino.</h3>
      <p>
        Es la <span className="lpw-num">{eggNum}</span>. Te avisamos cuando nazca.
      </p>
    </div>
  );
}

export default function WhitelistPage() {
  const [params] = useSearchParams();
  // Correo precargado desde el landing (Ticket del hero → /whitelist?email=…).
  const [email, setEmail] = useState(() => params.get('email') ?? '');
  const [name, setName] = useState('');
  const [habit, setHabit] = useState('');
  const [usesApp, setUsesApp] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');
  const captcha = useTurnstile(true);
  const eggNum = `#${fmt(BASE_COUNT + 1)}`;

  useEffect(() => {
    document.body.classList.add('lpw-theme');
    return () => document.body.classList.remove('lpw-theme');
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === 'loading') return;
    const value = email.trim();
    if (!value || !EMAIL_RE.test(value)) {
      setState('error');
      setError('Ingresá un correo válido.');
      return;
    }
    if (captcha.required && !captcha.token) {
      setState('error');
      setError('Completá la verificación anti-bot.');
      return;
    }
    setState('loading');
    const r = await joinWhitelist(
      { email: value, name: name.trim(), habit, usesApp: usesApp.trim() },
      captcha.token,
    );
    if (r.ok) {
      setState('done');
    } else {
      captcha.reset();
      setState('error');
      setError(r.message);
    }
  };

  return (
    <div className="lpw">
      <Spots />

      <nav className="lpw-nav">
        <Link className="lpw-logo" to="/">
          <span className="lpw-logo-word">recall<span>yah</span></span>
        </Link>
        <span className="lpw-nav-tag">Adopciones abiertas</span>
      </nav>

      <main className="lpw-wl">
        <section className="lpw-wl-copy">
          <h1>
            Apartá tu <span className="lpw-egg-word">mascota</span>.
          </h1>
          <p className="lpw-sub">
            Dejanos tu correo y, si querés, contanos un poco. <strong>Cero spam.</strong>
          </p>
          <img
            className="lpw-wl-gecko"
            src={heroGecko}
            alt="El gecko de Recallyah, sonriente y con una medalla de oro al cuello"
          />
        </section>

        <section className="lpw-wl-panel" aria-label="Reservá tu lugar">
          {state === 'done' ? (
            <Egg eggNum={eggNum} />
          ) : (
            <form className="lpw-form" onSubmit={submit} noValidate>
              <div className="lpw-field">
                <label htmlFor="wl-email">
                  Tu correo <span className="lpw-req">*</span>
                </label>
                <input
                  type="email"
                  id="wl-email"
                  inputMode="email"
                  placeholder="tucorreo@ejemplo.com"
                  autoComplete="email"
                  value={email}
                  className={`lpw-input ${state === 'error' ? 'is-error' : ''}`}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (state === 'error') setState('idle');
                  }}
                  required
                />
              </div>

              <div className="lpw-field">
                <label htmlFor="wl-name">
                  Tu nombre <span className="lpw-opt">(opcional)</span>
                </label>
                <input
                  type="text"
                  id="wl-name"
                  placeholder="¿Cómo te llamás?"
                  autoComplete="given-name"
                  value={name}
                  className="lpw-input"
                  maxLength={60}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="lpw-field">
                <span className="lpw-field-label">
                  ¿Qué hábito te cuesta más mantener? <span className="lpw-opt">(opcional)</span>
                </span>
                <div className="lpw-chips" role="radiogroup" aria-label="Hábito que más cuesta">
                  {HABITS.map((h) => (
                    <button
                      type="button"
                      key={h.id}
                      role="radio"
                      aria-checked={habit === h.id}
                      className={`lpw-chip ${habit === h.id ? 'is-on' : ''}`}
                      onClick={() => setHabit((cur) => (cur === h.id ? '' : h.id))}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="lpw-field">
                <label htmlFor="wl-app">
                  ¿Usás alguna app de hábitos? <span className="lpw-opt">(opcional)</span>
                </label>
                <input
                  type="text"
                  id="wl-app"
                  placeholder="Ej: Notion, Habitica, ninguna…"
                  value={usesApp}
                  className="lpw-input"
                  maxLength={80}
                  onChange={(e) => setUsesApp(e.target.value)}
                />
              </div>

              {captcha.widget}

              <button type="submit" className="lpw-submit" disabled={state === 'loading'}>
                {state === 'loading' ? 'Apartando…' : 'Apartar mi mascota'}
              </button>

              <div className="lpw-form-meta">
                {state === 'error' ? (
                  <span className="lpw-ticket-err">{error}</span>
                ) : (
                  <span>
                    <b>{fmt(BASE_COUNT)}</b> mascotas ya apartadas
                  </span>
                )}
              </div>
            </form>
          )}
        </section>
      </main>

      <footer className="lpw-footer">
        <nav className="lpw-footer-links" aria-label="Enlaces legales">
          <Link to="/legal/terminos">Términos</Link>
          <Link to="/legal/privacidad">Privacidad</Link>
          <Link to="/legal/reembolsos">Reembolsos</Link>
          <Link to="/soporte">Soporte</Link>
        </nav>
        <p>© 2026 Recallyah. Todos los derechos reservados.</p>
      </footer>
    </div>
  );
}
