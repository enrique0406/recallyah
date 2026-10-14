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
import { Calendar as IconCalendar, IconHabits, IconNotes, IconRoutines } from '@/shared/ui/icons';
import { BASE_COLORS, tagInk } from '@/domain/tags';
// Ilustraciones (extraídas del diseño de marca). Geckos + mockups.
import heroGecko from '@/assets/landing/waitlist/hero-gecko-medalla.png';
import phoneHabitos from '@/assets/landing/waitlist/phone-habitos.webp';
import step1 from '@/assets/landing/waitlist/step-1-anota.png';
import step2 from '@/assets/landing/waitlist/step-2-cumple.png';
import step3 from '@/assets/landing/waitlist/step-3-gana.png';
import closerPeek from '@/assets/landing/waitlist/closer-peek.png';
import closerSticker from '@/assets/landing/waitlist/closer-sticker.png';
import gcoinImg from '@/assets/coins/gcoin.png';
import geckcoinImg from '@/assets/coins/geckcoin.png';
// Recorte ajustado de /logo.png (esa versión tiene ~28% de margen transparente
// a cada lado, pensado para ícono de app/favicon) — sin ese aire, para que
// funcione pegado al texto como inicial del wordmark.
import logoMark from '@/assets/landing/logo-mark.png';
import './landing.css';

// Los 4 pilares del producto (coinciden con la barra de la app real). Mismos
// íconos que usa el TabBar de la app de verdad (lucide-react), no dibujos
// aparte — así lo que ve el visitante en el landing es lo que después ve
// logueado. Solo lo NO textual: título y copy salen de i18n (ver ./i18n).
const PILLARS_META = [
  { key: 'rutinas' as const, color: 'var(--coral)', Icon: IconRoutines },
  { key: 'habitos' as const, color: 'var(--azul)', Icon: IconHabits },
  { key: 'notas' as const, color: 'var(--dorado)', Icon: IconNotes },
  { key: 'calendario' as const, color: 'var(--coral-deep)', Icon: IconCalendar },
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

// Rotación/escala fijas para la nube de #hashtags (10 ejemplos, mismo orden
// en todos los idiomas): mezcla tamaños e inclinaciones para que se sienta
// desparramada, tipo stickers, no una fila prolija.
const TAG_CLOUD_STYLE = [
  { rot: -6, scale: 1.15 },
  { rot: 4, scale: 0.9 },
  { rot: -3, scale: 1.3 },
  { rot: 7, scale: 0.85 },
  { rot: -9, scale: 1.05 },
  { rot: 3, scale: 1.2 },
  { rot: -4, scale: 0.95 },
  { rot: 8, scale: 1.1 },
  { rot: -2, scale: 0.8 },
  { rot: 5, scale: 1.0 },
];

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
  const { lang } = useLanguage();
  const t = useMemo(() => getLandingCopy(lang), [lang]);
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

  const pillars = PILLARS_META.map((p) => ({ ...p, ...t.pillars.items[p.key] }));
  const benefits = BENEFITS_META.map((b) => ({ ...b, ...t.why.items[b.key] }));
  const steps = STEPS_META.map((s) => ({ ...s, ...t.steps.items[s.n] }));
  // Colores REALES del catálogo de tags (domain/tags.ts) — mismos hex que ve
  // el usuario logueado al crear un #hashtag propio, no una paleta inventada.
  const tagCloud = t.tags.examples.map((tag, i) => ({
    tag,
    color: BASE_COLORS[i % BASE_COLORS.length],
    style: TAG_CLOUD_STYLE[i % TAG_CLOUD_STYLE.length],
  }));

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
            <a href="#porque" className={activeSec === 'porque' ? 'is-active' : ''} onClick={scrollTo('porque')}>
              {t.nav.porQueFunciona}
            </a>
            <a href="#faq" className={activeSec === 'faq' ? 'is-active' : ''} onClick={scrollTo('faq')}>
              {t.nav.preguntas}
            </a>
          </nav>
          <div className="lpw-header-cta">
            <LanguageSwitcher variant="light" />
            <Link className="lpw-btn-login" to="/auth">{t.nav.iniciarSesion}</Link>
            <Link className="lpw-btn-gold lpw-btn-sm" to="/auth?mode=signup">{t.nav.crearCuenta}</Link>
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
            <Link className="lpw-btn-gold" to="/auth?mode=signup">{t.hero.ctaPrimary}</Link>
            <a className="lpw-btn-ghost" href="#funciona" onClick={scrollTo('funciona')}>
              {t.hero.ctaSecondary}
            </a>
          </div>
          <p className="lpw-hero-micro">{t.hero.micro}</p>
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
            <Link className="lpw-btn-gold" to="/auth?mode=signup">{t.mascota.cta}</Link>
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
              {/* Lo que gana el gecko HOY: gcoin y geckcoin reales (mismos
                  íconos que la tienda), no medallas. Varias, de tamaños
                  distintos, como si estuvieran lloviendo alrededor. */}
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
            <Link className="lpw-btn-gold" to="/auth?mode=signup">{t.racha.cta}</Link>
          </div>
          <div className="lpw-racha-stage lpw-reveal">
            <div className="lpw-racha-glow" aria-hidden="true" />
            <div className="lpw-evo-single">
              <div className="lpw-racha-badge">
                <span className="lpw-racha-badge-ico"><FlameIcon /></span>
                <b>12</b> {t.racha.diasBadge}
              </div>
              <EvoGecko tipo="ninja" fase={phase} alt={t.racha.geckoAlt(phase)} />
            </div>
            <div className="lpw-evo-phase">
              <span className="lpw-evo-phase-label">{t.racha.fase(phase)}</span>
              <div className="lpw-evo-dots" role="tablist" aria-label={t.racha.faseTabsAria}>
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="tab"
                    aria-selected={phase === n}
                    className={`lpw-racha-dot ${phase === n ? 'is-on' : ''}`}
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
                  <p.Icon />
                </span>
                <h3>{p.title}</h3>
                <p>{p.copy}</p>
              </article>
            ))}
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

      {/* ===== Hashtags: tu propio orden cruzando rutinas/hábitos/notas ===== */}
      <section className="lpw-tags" aria-label={t.tags.ariaLabel}>
        <div className="lpw-section-inner">
          <span className="lpw-eyebrow lpw-eyebrow--ink">{t.tags.eyebrow}</span>
          <h2 className="lpw-reveal-title"><HighlightGold texto={t.tags.title} /></h2>
          <p className="lpw-section-sub lpw-reveal">{t.tags.sub}</p>
        </div>
        <div className="lpw-tags-cloud lpw-reveal">
          {tagCloud.map(({ tag, color, style }) => (
            <span
              key={tag}
              className="lpw-tags-chip"
              style={{
                background: color.value,
                color: tagInk(color.rgb),
                '--rot': `${style.rot}deg`,
                fontSize: `${style.scale}rem`,
              } as React.CSSProperties}
            >
              #{tag}
            </span>
          ))}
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
          </div>
          <div className="lpw-reveal" style={{ '--reveal-delay': '0.12s' } as React.CSSProperties}>
            <div className="lpw-phone-card">
              <img
                src={phoneHabitos}
                alt={t.mobile.phoneAlt}
                loading="lazy"
                decoding="async"
              />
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
        <Link
          className="lpw-btn-gold lpw-reveal"
          style={{ '--reveal-delay': '0.1s' } as React.CSSProperties}
          to="/auth?mode=signup"
        >
          {t.closer.cta}
        </Link>
        <p className="lpw-closer-micro lpw-reveal" style={{ '--reveal-delay': '0.18s' } as React.CSSProperties}>
          {t.closer.microPre}
          <Link className="lpw-inline-link" to="/waitlist">
            {t.closer.microLink}
          </Link>
        </p>
        <img
          className="lpw-peek"
          src={closerPeek}
          alt={t.closer.peekAlt}
          loading="lazy"
          decoding="async"
        />
      </section>

      <footer className="lpw-footer">
        <nav className="lpw-footer-links" aria-label={t.footer.ariaEnlaces}>
          <Link to="/auth">{t.footer.iniciarSesion}</Link>
          <Link to="/auth?mode=signup">{t.footer.crearCuenta}</Link>
          <Link to="/waitlist">{t.footer.listaDeEspera}</Link>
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
