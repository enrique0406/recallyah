import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import GeckoPlayer from '@/features/habits/components/GeckoPlayer';
import { geckoFrames } from '@/data/petFrames';
import { usePetFrames } from '@/features/habits/hooks/usePetFrames';
import type { GeckoType } from '@/domain/types';
import IntroVideo, { shouldShowIntro } from './IntroVideo';
import CursorGlow from './CursorGlow';
import { useLanguage } from '@/i18n/LanguageContext';
import LanguageSwitcher from '@/i18n/LanguageSwitcher';
import { getLandingCopy } from './i18n';
// Ilustraciones (extraídas del diseño de marca). Geckos + mockups.
import heroGecko from '@/assets/landing/waitlist/hero-gecko-medalla.webp';
import step1 from '@/assets/landing/waitlist/step-1-anota.webp';
import step2 from '@/assets/landing/waitlist/step-2-cumple.webp';
import step3 from '@/assets/landing/waitlist/step-3-gana.webp';
import closerPeek from '@/assets/landing/waitlist/closer-peek.webp';
import closerSticker from '@/assets/landing/waitlist/closer-sticker.webp';
import { FlameIcon } from '@/shared/ui/FlameIcon';
import gcoinImg from '@/assets/coins/gcoin.png';
import geckcoinImg from '@/assets/coins/geckcoin.png';
// Recorte ajustado de /logo.png (esa versión tiene ~28% de margen transparente
// a cada lado, pensado para ícono de app/favicon) — sin ese aire, para que
// funcione pegado al texto como inicial del wordmark.
import logoMark from '@/assets/landing/logo-mark.webp';
import GymTeaser from './gym/GymTeaser';
import AppPhone from './shared/AppPhone';
import WhatsAppIcon from './gym/WhatsAppIcon';
import { waLink } from './gym/contact';
import './landing.css';

// Los 4 pilares del producto (coinciden con la barra de la app real). Solo lo
// NO textual: título y copy salen de i18n (ver ./i18n) según el idioma activo.
const PILLARS_META = [
  {
    key: 'rutinas' as const,
    color: 'var(--coral)',
    icon: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" />
      </>
    ),
  },
  {
    key: 'habitos' as const,
    color: 'var(--azul)',
    icon: <path d="M20 6 9 17l-5-5" />,
  },
  {
    key: 'notas' as const,
    color: 'var(--dorado)',
    icon: (
      <>
        <path d="M6 3h9l5 5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
        <path d="M14 3v6h6M9 13h6M9 17h4" />
      </>
    ),
  },
  {
    key: 'calendario' as const,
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
];

// Por qué funciona (beneficios). Sin personajes: iconos simples.
const BENEFITS_META = [
  {
    key: 'friccion' as const,
    icon: <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z" />,
  },
  {
    key: 'constancia' as const,
    icon: (
      <path d="M12 3c1 3-1 4-1 6a3 3 0 0 0 6 0c0-1 0-2-.5-3 2 2 3.5 4.5 3.5 7a7 7 0 1 1-14 0c0-4 3-6 6-10Z" />
    ),
  },
  {
    key: 'compania' as const,
    icon: (
      <path d="M12 21s-7-4.35-9.5-8.5C1 9 2.5 5.5 6 5.5c2 0 3 1.2 4 2.5 1-1.3 2-2.5 4-2.5 3.5 0 5 3.5 3.5 7C19 16.65 12 21 12 21Z" />
    ),
  },
];

const STEPS_META = [
  { n: '1' as const, img: step1 },
  { n: '2' as const, img: step2 },
  { n: '3' as const, img: step3 },
];

const APP_STORE_URL = 'https://apps.apple.com/cr/app/recallyah/id6794951200';
const PLAY_STORE_URL = 'https://play.google.com/store/search?q=recallyah&c=apps&hl=es';

function StoreButtons({
  labels,
  compact = false,
}: {
  labels: { ariaLabel: string; appStore: string; googlePlay: string };
  compact?: boolean;
}) {
  return (
    <div className={`lpw-store-buttons${compact ? ' lpw-store-buttons--compact' : ''}`} aria-label={labels.ariaLabel}>
      <a className="lpw-store-button" href={APP_STORE_URL} target="_blank" rel="noreferrer">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M17.1 12.5c0-2.4 2-3.6 2.1-3.7a4.6 4.6 0 0 0-3.6-1.9c-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9a4.9 4.9 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.3 2.5 1.3-.1 1.8-.8 3.4-.8s2 .8 3.4.8c1.4 0 2.3-1.2 3.1-2.5a11 11 0 0 0 1.4-2.9 4.2 4.2 0 0 1-3.1-4.3ZM14.6 5.3A4.2 4.2 0 0 0 15.6 2a4.6 4.6 0 0 0-3 1.6 4 4 0 0 0-1.1 3.2 3.8 3.8 0 0 0 3.1-1.5Z" />
        </svg>
        <span>{labels.appStore}</span>
      </a>
      <a className="lpw-store-button lpw-store-button--google" href={PLAY_STORE_URL} target="_blank" rel="noreferrer">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#00d7fe" d="M3.5 2.3 14.2 12 3.5 21.7c-.3-.4-.5-.9-.5-1.5V3.8c0-.6.2-1.1.5-1.5Z" />
          <path fill="#00f076" d="m14.2 12 3.3-2.9L5.3 2.2c-.7-.4-1.3-.3-1.8.1L14.2 12Z" />
          <path fill="#ffdb00" d="m14.2 12-10.7 9.7c.5.4 1.1.5 1.8.1l12.2-6.9-3.3-2.9Z" />
          <path fill="#f63448" d="m17.5 9.1-3.3 2.9 3.3 2.9 2.5-1.4c1.3-.7 1.3-1.9 0-2.6l-2.5-1.8Z" />
        </svg>
        <span>{labels.googlePlay}</span>
      </a>
    </div>
  );
}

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

const StarIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="m12 2 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 14.9 7.2 17l.9-5.4L4.2 7.7l5.4-.8L12 2Z" />
  </svg>
);

// Gecko animado con sus frames de idle REALES (6 frames, variante 'dark' para el
// fondo oscuro). Reusa el reproductor de la app: rAF, pausa fuera de pantalla y
// respeta prefers-reduced-motion. `key={tipo-fase}` remonta el player al cambiar
// de personaje o fase para que la animación arranque desde el frame 0.
function EvoGecko({
  tipo,
  fase,
  alt,
  onShownFase,
}: {
  tipo: GeckoType;
  fase: number;
  alt: string;
  onShownFase?: (fase: number) => void;
}) {
  const loaders = useMemo(() => geckoFrames(tipo, fase, 'idle', 'dark'), [tipo, fase]);
  const frames = usePetFrames(loaders, true);
  // usePetFrames no vacía el set viejo. Guardamos el último array NUEVO (cambio
  // de referencia) para no montar el adulto como fase 1. Si todavía no hay
  // hold, pintamos `frames` igual: si no, el primer paint queda en blanco.
  const faseRef = useRef(fase);
  useEffect(() => {
    faseRef.current = fase;
  }, [fase]);
  const [held, setHeld] = useState<{ fase: number; frames: string[] } | null>(null);
  useEffect(() => {
    if (frames.length) setHeld({ fase: faseRef.current, frames });
  }, [frames]);
  const view = held ?? (frames.length ? { fase, frames } : null);
  useEffect(() => {
    if (view) onShownFase?.(view.fase);
  }, [view, onShownFase]);
  if (!view) return null;
  return (
    <div className={`lpw-evo-scale${view.fase === 1 ? ' is-f1' : ''}`}>
      <GeckoPlayer
        key={`${tipo}-${view.fase}`}
        frames={view.frames}
        fps={7}
        className="lpw-evo3-gecko"
        alt={alt}
      />
    </div>
  );
}

export default function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [showIntro, setShowIntro] = useState(shouldShowIntro);
  const { lang } = useLanguage();
  const t = useMemo(() => getLandingCopy(lang), [lang]);
  // Sección 3: un solo gecko (ninja) que va pasando de fase 1 → 2 → 3.
  const [phase, setPhase] = useState(1);
  // Label/dots siguen al gecko EN PANTALLA (los frames nuevos tardan un tick).
  const [shownPhase, setShownPhase] = useState(1);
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
    const ids = ['mascota', 'hashtags', 'porque', 'funciona', 'faq'];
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

  const pillars = PILLARS_META.map((p) => ({ ...p, ...t.pillars.items[p.key] }));
  const benefits = BENEFITS_META.map((b) => ({ ...b, ...t.why.items[b.key] }));
  const steps = STEPS_META.map((s) => ({ ...s, ...t.steps.items[s.n] }));

  return (
    <div className="lpw" ref={rootRef}>
      {showIntro && <IntroVideo onDone={() => setShowIntro(false)} />}
      <CursorGlow />
      <Spots />

      {/* ===== Header sticky con acceso directo a las tiendas ===== */}
      <header className="lpw-header">
        <div className="lpw-header-inner">
          <a
            className="lpw-logo"
            href="#top"
            aria-label="Recallyah"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            {/* El isotipo ya ES una "R" (placa tinta + glifo crema): reemplaza
                la letra inicial del wordmark en vez de ir separado. */}
            <img className="lpw-logo-img" src={logoMark} alt="" width={44} height={53} aria-hidden="true" />
            <span className="lpw-logo-word" aria-hidden="true">ecall<span>yah</span></span>
          </a>
          <nav className="lpw-header-nav" aria-label={t.nav.ariaSecciones}>
            <a href="#mascota" className={activeSec === 'mascota' ? 'is-active' : ''} onClick={scrollTo('mascota')}>
              {t.nav.recompensa}
            </a>
            <a href="#funciona" className={activeSec === 'funciona' ? 'is-active' : ''} onClick={scrollTo('funciona')}>
              {t.nav.comoFunciona}
            </a>
            <a href="#hashtags" className={activeSec === 'hashtags' ? 'is-active' : ''} onClick={scrollTo('hashtags')}>
              {t.hashtags.navLabel}
            </a>
            <a href="#porque" className={activeSec === 'porque' ? 'is-active' : ''} onClick={scrollTo('porque')}>
              {t.nav.porQueFunciona}
            </a>
            <Link to="/board/gimnasios" className="lpw-nav-gym">
              {t.gym.navLabel}
            </Link>
            <a href="#faq" className={activeSec === 'faq' ? 'is-active' : ''} onClick={scrollTo('faq')}>
              {t.nav.preguntas}
            </a>
          </nav>
          <div className="lpw-header-cta">
            <LanguageSwitcher variant="dark" />
            <StoreButtons labels={t.stores} compact />
          </div>
        </div>
      </header>

      {/* ===== Sección 1: hero, frase centrada, SIN mascota ===== */}
      <main className="lpw-hero-center" id="top">
        <div className="lpw-hero-center-inner lpw-reveal">
          <span className="lpw-eyebrow">{t.hero.eyebrow}</span>
          <h1>
            {t.hero.titleLine1}<br />
            <span className="lpw-egg-word">{t.hero.titleLine2}</span>
          </h1>
          <p className="lpw-sub lpw-sub--center">{t.hero.sub}</p>
          <div className="lpw-hero-cta lpw-hero-cta--center">
            <StoreButtons labels={t.stores} />
            <a className="lpw-btn-ghost" href="#funciona" onClick={scrollTo('funciona')}>
              {t.hero.ctaSecondary}
            </a>
          </div>
          <p className="lpw-hero-micro">{t.hero.micro}</p>
          <Link className="lpw-gym-banner" to="/board/gimnasios">
            <span className="lpw-gym-banner-q">{t.gym.heroBanner}</span>
            <span className="lpw-gym-banner-cta">{t.gym.heroBannerCta} →</span>
          </Link>
          <a className="lpw-scroll-hint" href="#mascota" onClick={scrollTo('mascota')} aria-label={t.hero.verMasAria}>
            <span aria-hidden="true">↓</span>
          </a>
        </div>
      </main>

      {/* ===== Sección 2: el reveal de la mascota ===== */}
      <section className="lpw-reveal-sec" id="mascota" aria-label={t.mascota.ariaLabel}>
        <div className="lpw-reveal-inner">
          <div className="lpw-reveal-copy lpw-reveal">
            <span className="lpw-eyebrow lpw-eyebrow--ink">{t.mascota.eyebrow}</span>
            <h2><HighlightGold texto={t.mascota.title} /></h2>
            <p>{t.mascota.body}</p>
          </div>
          <div className="lpw-reveal-stage lpw-reveal">
            <div className="lpw-reveal-bubble">{t.mascota.bubble}</div>
            <div className="lpw-reveal-gecko-wrap">
              <img
                className="lpw-reveal-gecko"
                src={heroGecko}
                alt={t.mascota.geckoAlt}
                decoding="async"
              />
              <img className="lpw-reveal-coin lpw-reveal-coin--1" src={geckcoinImg} alt="" aria-hidden="true" />
              <img className="lpw-reveal-coin lpw-reveal-coin--2" src={gcoinImg} alt="" aria-hidden="true" />
              <img className="lpw-reveal-coin lpw-reveal-coin--3" src={geckcoinImg} alt="" aria-hidden="true" />
              <img className="lpw-reveal-coin lpw-reveal-coin--4" src={gcoinImg} alt="" aria-hidden="true" />
              <img className="lpw-reveal-coin lpw-reveal-coin--5" src={geckcoinImg} alt="" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      {/* ===== Sección 3: la racha (destacada, gecko animado) ===== */}
      <section className="lpw-racha" aria-label={t.racha.ariaLabel}>
        <div className="lpw-racha-inner">
          <div className="lpw-racha-copy lpw-reveal">
            <span className="lpw-eyebrow lpw-eyebrow--dark">{t.racha.eyebrow}</span>
            <h2>{t.racha.title}</h2>
            <p>
              <RichBody texto={t.racha.body} />
            </p>
            <div className="lpw-racha-stats">
              <div className="lpw-racha-stat">
                <span className="lpw-racha-ico"><FlameIcon /></span>
                <span className="lpw-racha-num">12</span>
                <span className="lpw-racha-lbl">{t.racha.diasDeRacha}</span>
              </div>
              <div className="lpw-racha-stat">
                <span className="lpw-racha-ico lpw-racha-ico--gold"><StarIcon /></span>
                <span className="lpw-racha-num">3</span>
                <span className="lpw-racha-lbl">{t.racha.fasesDeEvolucion}</span>
              </div>
            </div>
          </div>
          <div className="lpw-racha-stage lpw-reveal">
            <div className="lpw-racha-glow" aria-hidden="true" />
            <div className="lpw-evo-single">
              <div className="lpw-racha-badge">
                <span className="lpw-racha-badge-ico"><FlameIcon /></span>
                <b>12</b> {t.racha.diasBadge}
              </div>
              <EvoGecko
                tipo="ninja"
                fase={phase}
                alt={t.racha.geckoAlt(shownPhase)}
                onShownFase={setShownPhase}
              />
            </div>
            <div className="lpw-evo-phase">
              <span className="lpw-evo-phase-label">{t.racha.fase(shownPhase)}</span>
              <div className="lpw-evo-dots" role="tablist" aria-label={t.racha.faseTabsAria}>
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="tab"
                    aria-selected={shownPhase === n}
                    className={`lpw-racha-dot ${shownPhase === n ? 'is-on' : ''}`}
                    onClick={() => setPhase(n)}
                    aria-label={t.racha.faseAria(n)}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Pilares: qué es Recallyah ===== */}
      <section className="lpw-pillars-wrap" aria-label={t.pillars.ariaLabel}>
        <div className="lpw-section-inner">
          <h2 className="lpw-reveal-title">{t.pillars.title}</h2>
          <p className="lpw-section-sub lpw-reveal">{t.pillars.sub}</p>
          <div className="lpw-pillars">
            {pillars.map((p, i) => (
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

      {/* ===== Bloque para gimnasios (Recallyah Board): a mitad de página para que se vea ===== */}
      <GymTeaser t={t.gym} />

      {/* ===== Hashtags: organización flexible en toda la app ===== */}
      <section className="lpw-hashtags" id="hashtags" aria-label={t.hashtags.ariaLabel}>
        <div className="lpw-hashtags-inner">
          <div className="lpw-hashtags-copy lpw-reveal">
            <span className="lpw-eyebrow lpw-eyebrow--ink">{t.hashtags.eyebrow}</span>
            <h2>{t.hashtags.title}</h2>
            <p>{t.hashtags.body}</p>
          </div>
          <div className="lpw-hashtag-demo lpw-reveal" style={{ '--reveal-delay': '0.12s' } as React.CSSProperties}>
            <div className="lpw-hashtag-input" aria-hidden="true">
              <span>#</span>
              <span>{t.hashtags.placeholder}</span>
              <b>+</b>
            </div>
            <div className="lpw-hashtag-cloud">
              {t.hashtags.examples.map((tag, index) => (
                <span
                  className={`lpw-hashtag-chip lpw-hashtag-chip--${index + 1}`}
                  key={tag}
                  style={{ '--tag-delay': `${index * 0.08}s` } as React.CSSProperties}
                >
                  #{tag}
                </span>
              ))}
            </div>
            <p className="lpw-hashtag-hint">{t.hashtags.hint}</p>
          </div>
        </div>
      </section>

      {/* ===== Por qué funciona (beneficios, sin personajes) ===== */}
      <section className="lpw-why" id="porque" aria-label={t.why.ariaLabel}>
        <div className="lpw-section-inner">
          <h2 className="lpw-reveal-title">{t.why.title}</h2>
          <p className="lpw-section-sub lpw-reveal">{t.why.sub}</p>
          <div className="lpw-why-grid">
            {benefits.map((b, i) => (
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
      <section className="lpw-steps" id="funciona" aria-label={t.steps.ariaLabel}>
        <div className="lpw-steps-inner">
          <h2 className="lpw-reveal-title">{t.steps.title}</h2>
          <div className="lpw-steps-grid">
            {steps.map((s, i) => (
              <div
                className="lpw-step lpw-reveal"
                key={s.n}
                style={{ '--reveal-delay': `${i * 0.1}s` } as React.CSSProperties}
              >
                <span className="lpw-step-n">{`0${s.n}`}</span>
                <img src={s.img} alt={s.alt} loading="lazy" decoding="async" className="lpw-idle" />
                <h3>{s.title}</h3>
                <p className="lpw-step-copy">{s.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== En tu teléfono ===== */}
      <section className="lpw-mobile" aria-label={t.mobile.ariaLabel}>
        <div className="lpw-mobile-inner">
          <div className="lpw-mobile-copy lpw-reveal">
            <h2>
              {t.mobile.titlePre}<span>{t.mobile.titleHighlight}</span>.
            </h2>
            <p className="lpw-mobile-micro">{t.mobile.micro}</p>
            <p className="lpw-mobile-body">{t.mobile.body}</p>
            <StoreButtons labels={t.stores} />
          </div>
          <div className="lpw-reveal" style={{ '--reveal-delay': '0.12s' } as React.CSSProperties}>
            {/* Capturas reales de la app: "Hoy" atrás, "Hábitos" adelante. */}
            <div className="lpw-phones">
              <AppPhone shot="hoy" alt="" className="lpw-phone lpw-phone--back" />
              <AppPhone shot="habitos" alt={t.mobile.phoneAlt} className="lpw-phone lpw-phone--front" />
            </div>
          </div>
        </div>
      </section>

      {/* ===== Preguntas frecuentes (acordeón) ===== */}
      <section className="lpw-faq" id="faq" aria-label={t.faq.ariaLabel}>
        <div className="lpw-faq-inner">
          <h2 className="lpw-reveal-title">{t.faq.title}</h2>
          <div className="lpw-faq-list lpw-reveal">
            {t.faq.items.map((f, i) => {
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
      <section className="lpw-closer" aria-label={t.closer.ariaLabel}>
        <img className="lpw-sticker lpw-idle" src={closerSticker} alt="" aria-hidden="true" loading="lazy" decoding="async" />
        <h2 className="lpw-reveal-title">{t.closer.title}</h2>
        <div className="lpw-reveal" style={{ '--reveal-delay': '0.1s' } as React.CSSProperties}>
          <StoreButtons labels={t.stores} />
        </div>
        <img
          className="lpw-peek"
          src={closerPeek}
          alt={t.closer.peekAlt}
          loading="lazy"
          decoding="async"
        />
      </section>

      <a
        className="lpw-wa-float"
        href={waLink(t.gym.waQuickMessage)}
        target="_blank"
        rel="noreferrer"
        aria-label={t.gym.floatAria}
      >
        <WhatsAppIcon />
      </a>

      <footer className="lpw-footer">
        <nav className="lpw-footer-links" aria-label={t.footer.ariaEnlaces}>
          <Link to="/legal/terminos">{t.footer.terminos}</Link>
          <Link to="/legal/privacidad">{t.footer.privacidad}</Link>
          <Link to="/legal/reembolsos">{t.footer.reembolsos}</Link>
          <Link to="/soporte">{t.footer.soporte}</Link>
          <Link to="/borrar-cuenta">{t.footer.borrarCuenta}</Link>
        </nav>
        <p>{t.footer.copyright}</p>
      </footer>
    </div>
  );
}

// Negrita/resalte inline **así** para textos traducidos que lo necesitan (el h2 de
// la mascota resalta una palabra en dorado; el body de la racha resalta "puntos").
// Mismo formato **texto** que usan los documentos legales del proyecto.
function HighlightGold({ texto }: { texto: string }) {
  const partes = texto.split('**');
  return (
    <>
      {partes.map((p, i) =>
        i % 2 === 1 ? (
          <span key={i} className="lpw-mark-gold">{p}</span>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

function RichBody({ texto }: { texto: string }) {
  const partes = texto.split('**');
  return (
    <>
      {partes.map((p, i) => (i % 2 === 1 ? <strong key={i}>{p}</strong> : <Fragment key={i}>{p}</Fragment>))}
    </>
  );
}
