import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import GeckoPlayer from '@/features/habits/components/GeckoPlayer';
import { geckoFrames } from '@/data/petFrames';
import { usePetFrames } from '@/features/habits/hooks/usePetFrames';
import type { GeckoType } from '@/domain/types';
import IntroVideo, { shouldShowIntro } from './IntroVideo';
import CursorGlow from './CursorGlow';
// Ilustraciones (extraídas del diseño de marca). Geckos + mockups.
import heroGecko from '@/assets/landing/waitlist/hero-gecko-medalla.png';
import phoneHabitos from '@/assets/landing/waitlist/phone-habitos.webp';
import step1 from '@/assets/landing/waitlist/step-1-anota.png';
import step2 from '@/assets/landing/waitlist/step-2-cumple.png';
import step3 from '@/assets/landing/waitlist/step-3-gana.png';
import closerPeek from '@/assets/landing/waitlist/closer-peek.png';
import closerSticker from '@/assets/landing/waitlist/closer-sticker.png';
import './landing.css';

// Los 4 pilares del producto (coinciden con la barra de la app real).
const PILLARS = [
  {
    key: 'rutinas',
    title: 'Rutinas',
    copy: 'Armá tu día por franjas —mañana, tarde, noche— y seguí lo que de verdad importa.',
    color: 'var(--coral)',
    icon: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" />
      </>
    ),
  },
  {
    key: 'habitos',
    title: 'Hábitos',
    copy: 'Marcá, sumá rachas y mirá tu progreso real. Sin culpa, con constancia.',
    color: 'var(--azul)',
    icon: <path d="M20 6 9 17l-5-5" />,
  },
  {
    key: 'notas',
    title: 'Notas',
    copy: 'Anotá ideas al vuelo con un editor limpio y etiquetas para encontrarlas después.',
    color: 'var(--dorado)',
    icon: (
      <>
        <path d="M6 3h9l5 5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
        <path d="M14 3v6h6M9 13h6M9 17h4" />
      </>
    ),
  },
  {
    key: 'calendario',
    title: 'Calendario',
    copy: 'Rutinas, hábitos y eventos en una sola vista. Nada se te escapa.',
    color: 'var(--coral-deep)',
    icon: (
      <>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M3 10h18M8 2v4M16 2v4" />
        <circle cx="8" cy="15" r="1" fill="currentColor" stroke="none" />
        <circle cx="12" cy="15" r="1" fill="currentColor" stroke="none" />
      </>
    ),
  },
] as const;

// Por qué funciona (beneficios). Sin personajes: iconos simples.
const BENEFITS = [
  {
    key: 'friccion',
    title: 'Menos fricción',
    copy: 'Todo a un toque. Marcás el día y seguís con tu vida. Nada que configurar.',
    icon: <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z" />,
  },
  {
    key: 'constancia',
    title: 'Constancia, no perfección',
    copy: 'Las rachas premian volver, no ser perfecto. Un mal día no borra tu progreso.',
    icon: (
      <path d="M12 3c1 3-1 4-1 6a3 3 0 0 0 6 0c0-1 0-2-.5-3 2 2 3.5 4.5 3.5 7a7 7 0 1 1-14 0c0-4 3-6 6-10Z" />
    ),
  },
  {
    key: 'compania',
    title: 'No lo hacés solo',
    copy: 'Tu progreso toma forma y te acompaña. Cumplir se vuelve un motivo más para volver.',
    icon: (
      <path d="M12 21s-7-4.35-9.5-8.5C1 9 2.5 5.5 6 5.5c2 0 3 1.2 4 2.5 1-1.3 2-2.5 4-2.5 3.5 0 5 3.5 3.5 7C19 16.65 12 21 12 21Z" />
    ),
  },
] as const;

// Preguntas frecuentes (acordeón). Respuestas alineadas al sistema real de
// puntos/fases (PHASE_BOUNDS = 0/800/1600/2700).
const FAQ = [
  {
    q: '¿Recallyah es gratis?',
    a: 'Sí. Empezás gratis con rutinas, hábitos, notas y calendario. Más adelante habrá un plan Pro con extras, pero lo esencial no cuesta nada.',
  },
  {
    q: '¿Cómo crece la mascota?',
    a: 'Cada rutina o hábito que cumplís suma puntos. A los 800 tu gecko pasa a fase 2, a los 1600 a fase 3, y a los 2700 lo completás. No es por días sueltos: crece con lo que cumplís.',
  },
  {
    q: '¿Qué pasa si rompo la racha?',
    a: 'No perdés tu progreso: los puntos quedan. La racha (días seguidos) se reinicia, pero la retomás cuando quieras. Está para motivarte, no para castigarte.',
  },
  {
    q: '¿En qué dispositivos funciona?',
    a: 'En iOS, Android y web, siempre sincronizado. Empezás en el teléfono y seguís en la compu sin perder nada.',
  },
  {
    q: '¿Puedo elegir mi gecko?',
    a: 'Hay tres personajes —Mago, Ninja y Princesa— que vas descubriendo a medida que avanzás. Cada uno evoluciona por sus tres fases.',
  },
  {
    q: '¿Mis datos están seguros?',
    a: 'Sí. Tus datos viajan cifrados y nunca los vendemos. Para que la app funcione trabajamos con proveedores que procesan datos por nosotros —como el asistente de IA, las notificaciones y el correo—, y los listamos todos en nuestra Política de Privacidad. El asistente de IA solo se activa si vos lo aceptás, y podés desactivarlo cuando querás.',
  },
];

const STEPS = [
  { n: '01', img: step1, alt: 'Gecko azul anotando en una libreta', title: 'Anotá tu rutina', copy: 'Cargá hábitos, rutinas y notas en segundos.' },
  { n: '02', img: step2, alt: 'Gecko morado sacando músculos', title: 'Cumplila', copy: 'Marcá el día. Cada racha cuenta.' },
  { n: '03', img: step3, alt: 'Gecko verde celebrando entre estrellas', title: 'Ganá tu recompensa', copy: 'Sube de fase, gana medallas y te acompaña.' },
] as const;

// Manchas orgánicas de fondo (el cuerpo del propio gecko).
function Spots() {
  const paths = [
    { style: { top: '-3.75rem', left: '-5rem', width: '21.25rem' }, d: 'M44.8,-57.2C58.2,-46.6,69.2,-32.7,73.4,-16.6C77.5,-0.6,74.9,17.6,66.3,31.8C57.8,46,43.4,56.2,27.5,62.7C11.6,69.2,-5.8,72,-22.1,67.6C-38.4,63.2,-53.5,51.6,-62.6,36.3C-71.7,21,-74.8,2,-70.9,-15C-67,-32,-56.1,-47,-42.2,-57.6C-28.3,-68.2,-11.4,-74.4,2.9,-77.9C17.2,-81.4,31.4,-67.8,44.8,-57.2Z' },
    { style: { top: '40%', right: '-6.875rem', width: '20rem' }, d: 'M39.9,-51.8C52.3,-41.5,63.3,-29.5,68.2,-14.9C73.1,-0.3,71.9,16.9,63.9,30.2C55.9,43.5,41.1,52.9,25.4,59.2C9.7,65.5,-6.9,68.7,-22.7,64.6C-38.5,60.5,-53.5,49.1,-62.4,34.1C-71.3,19.1,-74.1,0.5,-69.8,-15.8C-65.5,-32.1,-54.1,-46.1,-40.4,-56.2C-26.7,-66.3,-13.4,-72.5,0.6,-73.2C14.5,-73.9,27.5,-62.1,39.9,-51.8Z' },
  ];
  return (
    <div className="lpw-spots" aria-hidden="true">
      {paths.map((p, i) => (
        <svg key={i} style={p.style} viewBox="0 0 200 200">
          <path fill="#C44563" d={p.d} transform="translate(100 100)" />
        </svg>
      ))}
    </div>
  );
}

// Íconos simples (sin emojis) para la racha.
const FlameIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 3c1 3-1 4-1 6a3 3 0 0 0 6 0c0-1 0-2-.5-3 2 2 3.5 4.5 3.5 7a7 7 0 1 1-14 0c0-4 3-6 6-10Z" />
  </svg>
);
const StarIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="m12 2 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 14.9 7.2 17l.9-5.4L4.2 7.7l5.4-.8L12 2Z" />
  </svg>
);

// Gecko animado con sus frames de idle REALES (6 frames, variante 'dark' para el
// fondo oscuro). Reusa el reproductor de la app: rAF, pausa fuera de pantalla y
// respeta prefers-reduced-motion. `key={tipo-fase}` remonta el player al cambiar
// de personaje o fase para que la animación arranque desde el frame 0.
function EvoGecko({ tipo, fase, alt }: { tipo: GeckoType; fase: number; alt: string }) {
  const loaders = useMemo(() => geckoFrames(tipo, fase, 'idle', 'dark'), [tipo, fase]);
  const frames = usePetFrames(loaders, true);
  return (
    <GeckoPlayer key={`${tipo}-${fase}`} frames={frames} fps={7} className="lpw-evo3-gecko" alt={alt} />
  );
}

export default function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [showIntro, setShowIntro] = useState(shouldShowIntro);
  // Sección 3: un solo gecko (ninja) que va pasando de fase 1 → 2 → 3.
  const [phase, setPhase] = useState(1);
  // Acordeón de FAQ (primera abierta) + sección activa para el nav.
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const [activeSec, setActiveSec] = useState('');

  useEffect(() => {
    document.body.classList.add('lpw-theme');
    return () => document.body.classList.remove('lpw-theme');
  }, []);

  // Reveal por scroll: un único IntersectionObserver marca .is-in y desuscribe.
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

  // Reveal REVERSIBLE de los títulos: animan al entrar Y al salir del viewport
  // (blur + escala vía CSS). Se re-anima cada vez, para que se sienta vivo.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('.lpw-reveal-title'));
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => e.target.classList.toggle('is-in', e.isIntersecting));
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.25 },
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Scrollspy: marca el enlace del nav de la sección visible.
  useEffect(() => {
    const ids = ['mascota', 'porque', 'funciona', 'faq'];
    const secs = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (secs.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActiveSec(e.target.id);
        });
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    secs.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  // La mascota va pasando de fase automáticamente (1 → 2 → 3 → 1). Sin auto-avance
  // si el usuario pide menos movimiento (igual se puede tocar los puntos).
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setPhase((p) => (p % 3) + 1), 2600);
    return () => window.clearInterval(t);
  }, []);

  const scrollTo = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };


  return (
    <div className="lpw" ref={rootRef}>
      {showIntro && <IntroVideo onDone={() => setShowIntro(false)} />}
      <CursorGlow />
      <Spots />

      {/* ===== Header sticky con acceso a la cuenta ===== */}
      <header className="lpw-header">
        <div className="lpw-header-inner">
          <a
            className="lpw-logo"
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <img className="lpw-logo-img" src="/logo.png" alt="" width={28} height={28} />
            <span className="lpw-logo-word">recall<span>yah</span></span>
          </a>
          <nav className="lpw-header-nav" aria-label="Secciones">
            <a href="#mascota" className={activeSec === 'mascota' ? 'is-active' : ''} onClick={scrollTo('mascota')}>
              La recompensa
            </a>
            <a href="#funciona" className={activeSec === 'funciona' ? 'is-active' : ''} onClick={scrollTo('funciona')}>
              Cómo funciona
            </a>
            <a href="#porque" className={activeSec === 'porque' ? 'is-active' : ''} onClick={scrollTo('porque')}>
              Por qué funciona
            </a>
            <a href="#faq" className={activeSec === 'faq' ? 'is-active' : ''} onClick={scrollTo('faq')}>
              Preguntas
            </a>
          </nav>
          <div className="lpw-header-cta">
            <Link className="lpw-btn-login" to="/auth">Iniciar sesión</Link>
            <Link className="lpw-btn-gold lpw-btn-sm" to="/auth?mode=signup">Crear cuenta</Link>
          </div>
        </div>
      </header>

      {/* ===== Sección 1: hero, frase centrada, SIN mascota ===== */}
      <main className="lpw-hero-center" id="top">
        <div className="lpw-hero-center-inner lpw-reveal">
          <span className="lpw-eyebrow">Rutinas · Hábitos · Notas · Calendario</span>
          <h1>
            Cumplí lo que te importa,<br />
            <span className="lpw-egg-word">un día a la vez</span>.
          </h1>
          <p className="lpw-sub lpw-sub--center">
            Recallyah junta tu día entero en un solo lugar —y le suma una recompensa que te va a
            dar ganas de volver mañana.
          </p>
          <div className="lpw-hero-cta lpw-hero-cta--center">
            <Link className="lpw-btn-gold" to="/auth?mode=signup">Crear cuenta gratis</Link>
            <a className="lpw-btn-ghost" href="#funciona" onClick={scrollTo('funciona')}>
              Cómo funciona
            </a>
          </div>
          <p className="lpw-hero-micro">Gratis para empezar · iOS, Android y web</p>
          <a className="lpw-scroll-hint" href="#mascota" onClick={scrollTo('mascota')} aria-label="Ver más">
            <span aria-hidden="true">↓</span>
          </a>
        </div>
      </main>

      {/* ===== Sección 2: el reveal de la mascota ===== */}
      <section className="lpw-reveal-sec" id="mascota" aria-label="La recompensa">
        <div className="lpw-reveal-inner">
          <div className="lpw-reveal-copy lpw-reveal">
            <span className="lpw-eyebrow lpw-eyebrow--ink">La recompensa</span>
            <h2>
              Sorpresa: te llevás una <span className="lpw-mark-gold">mascota</span>.
            </h2>
            <p>
              Cada vez que cumplís, un gecko crece con vos. Nace de un huevo, evoluciona y gana
              medallas. Es tu constancia, hecha personaje.
            </p>
            <Link className="lpw-btn-gold" to="/auth?mode=signup">Quiero la mía</Link>
          </div>
          <div className="lpw-reveal-stage lpw-reveal">
            <div className="lpw-reveal-bubble">Cada hábito cumplido me hace crecer. ¡1600 puntos y llegué a fase 3!</div>
            <img
              className="lpw-reveal-gecko"
              src={heroGecko}
              alt="El gecko de Recallyah, sonriente y con una medalla de oro al cuello"
              decoding="async"
            />
          </div>
        </div>
      </section>

      {/* ===== Sección 3: la racha (destacada, gecko animado) ===== */}
      <section className="lpw-racha" aria-label="Tu racha hace crecer al gecko">
        <div className="lpw-racha-inner">
          <div className="lpw-racha-copy lpw-reveal">
            <span className="lpw-eyebrow lpw-eyebrow--dark">Tu racha</span>
            <h2>No rompas la cadena.</h2>
            <p>
              Cada hábito o rutina que cumplís suma <strong>puntos</strong>: a los 800 tu gecko
              pasa a fase 2, a los 1600 a fase 3, y a 2700 lo completás. La racha te mantiene el
              ritmo.
            </p>
            <div className="lpw-racha-stats">
              <div className="lpw-racha-stat">
                <span className="lpw-racha-ico"><FlameIcon /></span>
                <span className="lpw-racha-num">12</span>
                <span className="lpw-racha-lbl">días de racha</span>
              </div>
              <div className="lpw-racha-stat">
                <span className="lpw-racha-ico lpw-racha-ico--gold"><StarIcon /></span>
                <span className="lpw-racha-num">3</span>
                <span className="lpw-racha-lbl">fases de evolución</span>
              </div>
            </div>
            <Link className="lpw-btn-gold" to="/auth?mode=signup">Empezar mi racha</Link>
          </div>
          <div className="lpw-racha-stage lpw-reveal">
            <div className="lpw-racha-glow" aria-hidden="true" />
            <div className="lpw-evo-single">
              <div className="lpw-racha-badge">
                <span className="lpw-racha-badge-ico"><FlameIcon /></span>
                <b>12</b> días
              </div>
              <EvoGecko tipo="ninja" fase={phase} alt={`Tu gecko en fase ${phase}`} />
            </div>
            <div className="lpw-evo-phase">
              <span className="lpw-evo-phase-label">Fase {phase}</span>
              <div className="lpw-evo-dots" role="tablist" aria-label="Fase del gecko">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="tab"
                    aria-selected={phase === n}
                    className={`lpw-racha-dot ${phase === n ? 'is-on' : ''}`}
                    onClick={() => setPhase(n)}
                    aria-label={`Fase ${n}`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Pilares: qué es Recallyah ===== */}
      <section className="lpw-pillars-wrap" aria-label="Qué es Recallyah">
        <div className="lpw-section-inner">
          <h2 className="lpw-reveal-title">Todo lo tuyo, en un solo lugar.</h2>
          <p className="lpw-section-sub lpw-reveal">
            Sin diez apps abiertas. Recallyah es tu día completo, con la menor fricción posible.
          </p>
          <div className="lpw-pillars">
            {PILLARS.map((p, i) => (
              <article
                className="lpw-pillar lpw-reveal"
                key={p.key}
                style={{ '--reveal-delay': `${i * 0.08}s`, '--pillar': p.color } as React.CSSProperties}
              >
                <span className="lpw-pillar-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {p.icon}
                  </svg>
                </span>
                <h3>{p.title}</h3>
                <p>{p.copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Por qué funciona (beneficios, sin personajes) ===== */}
      <section className="lpw-why" id="porque" aria-label="Por qué funciona">
        <div className="lpw-section-inner">
          <h2 className="lpw-reveal-title">Hecho para que no falles.</h2>
          <p className="lpw-section-sub lpw-reveal">
            No es fuerza de voluntad. Es un sistema que hace más fácil volver cada día.
          </p>
          <div className="lpw-why-grid">
            {BENEFITS.map((b, i) => (
              <article
                className="lpw-why-card lpw-reveal"
                key={b.key}
                style={{ '--reveal-delay': `${i * 0.1}s` } as React.CSSProperties}
              >
                <span className="lpw-why-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    {b.icon}
                  </svg>
                </span>
                <h3>{b.title}</h3>
                <p>{b.copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Así funciona (secuencia real) ===== */}
      <section className="lpw-steps" id="funciona" aria-label="Cómo funciona Recallyah">
        <div className="lpw-steps-inner">
          <h2 className="lpw-reveal-title">Así funciona</h2>
          <div className="lpw-steps-grid">
            {STEPS.map((s, i) => (
              <div
                className="lpw-step lpw-reveal"
                key={s.n}
                style={{ '--reveal-delay': `${i * 0.1}s` } as React.CSSProperties}
              >
                <span className="lpw-step-n">{s.n}</span>
                <img src={s.img} alt={s.alt} loading="lazy" decoding="async" className="lpw-idle" />
                <h3>{s.title}</h3>
                <p className="lpw-step-copy">{s.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== En tu teléfono ===== */}
      <section className="lpw-mobile" aria-label="Recallyah en tu teléfono">
        <div className="lpw-mobile-inner">
          <div className="lpw-mobile-copy lpw-reveal">
            <h2>
              Todo vive <span>en tu teléfono</span>.
            </h2>
            <p className="lpw-mobile-micro">iOS, Android y web · siempre sincronizado</p>
            <p className="lpw-mobile-body">
              Abrí la app, marcá el día y seguí con tu vida. Tu progreso te espera en cualquier
              dispositivo.
            </p>
          </div>
          <div className="lpw-reveal" style={{ '--reveal-delay': '0.12s' } as React.CSSProperties}>
            <div className="lpw-phone-card">
              <img
                src={phoneHabitos}
                alt="Recallyah en un iPhone: pantalla de hábitos con racha de 4 días y progreso del día"
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ===== Preguntas frecuentes (acordeón) ===== */}
      <section className="lpw-faq" id="faq" aria-label="Preguntas frecuentes">
        <div className="lpw-faq-inner">
          <h2 className="lpw-reveal-title">Preguntas frecuentes</h2>
          <div className="lpw-faq-list lpw-reveal">
            {FAQ.map((f, i) => {
              const open = faqOpen === i;
              return (
                <div className={`lpw-faq-item ${open ? 'is-open' : ''}`} key={i}>
                  <button
                    type="button"
                    className="lpw-faq-q"
                    aria-expanded={open}
                    onClick={() => setFaqOpen(open ? null : i)}
                  >
                    <span>{f.q}</span>
                    <span className="lpw-faq-ico" aria-hidden="true">+</span>
                  </button>
                  <div className="lpw-faq-a">
                    <div className="lpw-faq-a-in">
                      <p>{f.a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===== CTA final ===== */}
      <section className="lpw-closer" aria-label="Empezá con Recallyah">
        <img className="lpw-sticker lpw-idle" src={closerSticker} alt="" aria-hidden="true" loading="lazy" decoding="async" />
        <h2 className="lpw-reveal-title">¿Qué hábito vas a empezar?</h2>
        <Link
          className="lpw-btn-gold lpw-reveal"
          style={{ '--reveal-delay': '0.1s' } as React.CSSProperties}
          to="/auth?mode=signup"
        >
          Crear cuenta gratis
        </Link>
        <p className="lpw-closer-micro lpw-reveal" style={{ '--reveal-delay': '0.18s' } as React.CSSProperties}>
          Gratis al empezar · Cero spam ·{' '}
          <Link className="lpw-inline-link" to="/waitlist">
            ¿preferís esperar? sumate a la lista
          </Link>
        </p>
        <img
          className="lpw-peek"
          src={closerPeek}
          alt="Gecko amarillo asomándose, soñando con pesas, deporte y comida saludable"
          loading="lazy"
          decoding="async"
        />
      </section>

      <footer className="lpw-footer">
        <nav className="lpw-footer-links" aria-label="Enlaces">
          <Link to="/auth">Iniciar sesión</Link>
          <Link to="/auth?mode=signup">Crear cuenta</Link>
          <Link to="/waitlist">Lista de espera</Link>
          <Link to="/legal/terminos">Términos</Link>
          <Link to="/legal/privacidad">Privacidad</Link>
          <Link to="/legal/reembolsos">Reembolsos</Link>
          <Link to="/soporte">Soporte</Link>
          <Link to="/borrar-cuenta">Borrar cuenta</Link>
        </nav>
        <p>© 2026 Recallyah. Todos los derechos reservados.</p>
      </footer>
    </div>
  );
}
