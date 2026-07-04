import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { joinWhitelist } from '@/data/whitelist';
import { useTurnstile } from '@/shared/ui/useTurnstile';
// Ilustraciones del landing "Apartá tu mascota" (extraídas del diseño original).
import heroGecko from '@/assets/landing/waitlist/hero-gecko-medalla.png';
import step1 from '@/assets/landing/waitlist/step-1-anota.png';
import step2 from '@/assets/landing/waitlist/step-2-cumple.png';
import step3 from '@/assets/landing/waitlist/step-3-gana.png';
import phoneHabitos from '@/assets/landing/waitlist/phone-habitos.webp';
import closerPeek from '@/assets/landing/waitlist/closer-peek.png';
import closerSticker from '@/assets/landing/waitlist/closer-sticker.png';
import './landing.css';

// Base "social" del contador (igual que el diseño original). El número que se
// le asigna a quien reserva es el siguiente: BASE + 1.
const BASE_COUNT = 1247;
const fmt = (n: number) => n.toLocaleString('es-CR');

const STEPS = [
  { n: '01', img: step1, alt: 'Gecko azul anotando en una libreta', title: 'Anotá tu rutina' },
  { n: '02', img: step2, alt: 'Gecko morado sacando músculos', title: 'Cumplila' },
  { n: '03', img: step3, alt: 'Gecko verde celebrando entre estrellas', title: 'Tu mascota gana' },
] as const;

// Manchas orgánicas de fondo (el cuerpo del propio gecko).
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
      <svg style={{ top: '18%', right: '-6.875rem', width: '18.75rem' }} viewBox="0 0 200 200">
        <path
          fill="#C44563"
          d="M39.9,-51.8C52.3,-41.5,63.3,-29.5,68.2,-14.9C73.1,-0.3,71.9,16.9,63.9,30.2C55.9,43.5,41.1,52.9,25.4,59.2C9.7,65.5,-6.9,68.7,-22.7,64.6C-38.5,60.5,-53.5,49.1,-62.4,34.1C-71.3,19.1,-74.1,0.5,-69.8,-15.8C-65.5,-32.1,-54.1,-46.1,-40.4,-56.2C-26.7,-66.3,-13.4,-72.5,0.6,-73.2C14.5,-73.9,27.5,-62.1,39.9,-51.8Z"
          transform="translate(100 100)"
        />
      </svg>
    </div>
  );
}

// Boleto de reserva: captura el correo para la whitelist (POST /api/whitelist).
function Ticket({ onReserved }: { onReserved: () => void }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');
  const captcha = useTurnstile(true);
  const eggNum = `#${fmt(BASE_COUNT + 1)}`;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === 'loading') return;
    const value = email.trim();
    if (!value || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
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
    const r = await joinWhitelist(value, captcha.token);
    if (r.ok) {
      setState('done');
      onReserved();
    } else {
      captcha.reset();
      setState('error');
      setError(r.message);
    }
  };

  if (state === 'done') {
    return (
      <div className="lpw-ticket" id="ticket">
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
      </div>
    );
  }

  return (
    <div className="lpw-ticket" id="ticket">
      <form onSubmit={submit} noValidate>
        <div className="lpw-ticket-row">
          <label htmlFor="lpw-email" className="lpw-visually-hidden">
            Tu correo electrónico
          </label>
          <input
            type="email"
            id="lpw-email"
            inputMode="email"
            placeholder="tucorreo@ejemplo.com"
            autoComplete="email"
            value={email}
            className={state === 'error' ? 'is-error' : ''}
            onChange={(e) => {
              setEmail(e.target.value);
              if (state === 'error') setState('idle');
            }}
            required
          />
          <button type="submit" disabled={state === 'loading'}>
            {state === 'loading' ? 'Apartando…' : 'Apartar mi mascota'}
          </button>
        </div>
        {captcha.widget}
        <div className="lpw-ticket-meta">
          {state === 'error' ? (
            <span className="lpw-ticket-err">{error}</span>
          ) : (
            <span>
              <b>{fmt(BASE_COUNT)}</b> mascotas ya apartadas
            </span>
          )}
        </div>
      </form>
    </div>
  );
}

export default function LandingPage() {
  const navigate = useNavigate();
  const [reserved, setReserved] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Tema del landing: fondo coral, sin scrollbar visible del shell.
  useEffect(() => {
    document.body.classList.add('lpw-theme');
    return () => document.body.classList.remove('lpw-theme');
  }, []);

  // Reveal por scroll: un único IntersectionObserver marca .is-in y se
  // desuscribe del elemento. Barato hasta en gama baja (no corre en cada
  // scroll). Si el navegador no lo soporta, mostramos todo de una.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('.lpw-reveal'));
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            obs.unobserve(e.target);
          }
        });
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.15 },
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="lpw" ref={rootRef}>
      <Spots />

      <nav className="lpw-nav">
        <a className="lpw-logo" href="#ticket" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0 }); }}>
          recall<span>yah</span>
        </a>
        <span className="lpw-nav-tag">Adopciones abiertas</span>
      </nav>

      <main className="lpw-hero">
        <section className="lpw-copy lpw-reveal">
          <h1>
            Tus hábitos están a punto de tener <span className="lpw-egg-word">mascota</span>.
          </h1>
          <p className="lpw-sub">
            Nace, crece y gana medallas con vos. <strong>Apartá la tuya.</strong>
          </p>
          <Ticket onReserved={() => setReserved(true)} />
        </section>

        <section className="lpw-stage" aria-label="El gecko de Recallyah">
          <div className="lpw-bubble">
            {reserved
              ? '¡Esa es la actitud! Nos vemos en el lanzamiento.'
              : 'Esta medalla podría ser tuya. Bueno, una parecida.'}
          </div>
          <img
            className="lpw-gecko"
            src={heroGecko}
            alt="El gecko de Recallyah, sonriente y con una medalla de oro al cuello"
          />
          <div className="lpw-podium" aria-hidden="true" />
        </section>
      </main>

      <section className="lpw-steps" aria-label="Cómo funciona Recallyah">
        <div className="lpw-steps-inner">
          <h2 className="lpw-reveal">Así funciona</h2>
          <div className="lpw-steps-grid">
            {STEPS.map((s, i) => (
              <div
                className="lpw-step lpw-reveal"
                key={s.n}
                style={{ '--reveal-delay': `${i * 0.1}s` } as React.CSSProperties}
              >
                <span className="lpw-step-n">{s.n}</span>
                <img src={s.img} alt={s.alt} loading="lazy" />
                <h3>{s.title}</h3>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lpw-mobile" aria-label="Recallyah en tu teléfono">
        <div className="lpw-mobile-inner">
          <div className="lpw-mobile-copy lpw-reveal">
            <h2>
              Tu mascota vive <span>en tu teléfono</span>.
            </h2>
            <p className="lpw-mobile-micro">iOS y Android · desde el día uno</p>
          </div>
          <div className="lpw-reveal" style={{ '--reveal-delay': '0.12s' } as React.CSSProperties}>
            <div className="lpw-phone-card">
              <img
                src={phoneHabitos}
                alt="Recallyah en un iPhone: pantalla de hábitos con el gecko ninja, racha de 4 días y progreso del día"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="lpw-closer" aria-label="Apartá tu mascota">
        <img className="lpw-sticker" src={closerSticker} alt="" aria-hidden="true" loading="lazy" />
        <h2 className="lpw-reveal">¿Qué hábito vas a empezar?</h2>
        <a
          className="lpw-btn-gold lpw-reveal"
          style={{ '--reveal-delay': '0.1s' } as React.CSSProperties}
          href="#ticket"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById('ticket')?.scrollIntoView({ behavior: 'smooth' });
          }}
        >
          Apartar mi mascota
        </a>
        <p className="lpw-closer-micro lpw-reveal" style={{ '--reveal-delay': '0.18s' } as React.CSSProperties}>
          Gratis al lanzar · Cero spam
        </p>
        <img
          className="lpw-peek lpw-reveal"
          src={closerPeek}
          alt="Gecko amarillo asomándose, soñando con pesas, deporte y comida saludable"
          loading="lazy"
        />
      </section>

      <footer className="lpw-footer">
        <nav className="lpw-footer-links" aria-label="Enlaces legales">
          <button onClick={() => navigate('/legal/terminos')}>Términos</button>
          <button onClick={() => navigate('/legal/privacidad')}>Privacidad</button>
          <button onClick={() => navigate('/legal/reembolsos')}>Reembolsos</button>
        </nav>
        <p>© 2026 Recallyah. Todos los derechos reservados.</p>
      </footer>
    </div>
  );
}
