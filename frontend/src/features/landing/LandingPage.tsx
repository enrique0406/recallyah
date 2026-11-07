import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion, type Variants } from 'framer-motion';
import {
  Sprout,
  BarChartBig,
  Files,
  CalendarRange,
  Mic,
  Bell,
  ChevronRight,
  Check,
  Sparkles,
  Flame,
} from 'lucide-react';
import { joinWhitelist } from '@/data/whitelist';
import geckoImg from '@/assets/pet/gecko/princesa/fase3/idle/light/1.png';
import './landing.css';

// Asset de public/ → se referencia por URL (no se importa como módulo).
const logoUrl = '/logo.png';

// Frases que rotan en el hero (dorado).
const PHRASES = ['Más claridad.', 'Más enfoque.', 'Más progreso.', 'Más control.'];

const NAV = [
  { id: 'sistema', label: '¿Cómo funciona?' },
  { id: 'beneficios', label: 'Beneficios' },
  { id: 'precios', label: 'Precios y planes' },
  { id: 'preguntas', label: 'Preguntas' },
];

// Pasos de "No es una lista, es un sistema".
const STEPS = [
  {
    accent: '#f6c453',
    eyebrow: 'Captura',
    title: 'Todo en un solo lugar',
    text: 'Rutinas, hábitos y notas siempre a mano. Hablás y la IA lo crea por vos — sin abrir mil apps.',
  },
  {
    accent: '#3d95ff',
    eyebrow: 'Organiza',
    title: 'Calendario y recordatorios',
    text: 'Tus rutinas se acomodan solas en la semana y los recordatorios te avisan a tiempo.',
  },
  {
    accent: '#22c55e',
    eyebrow: 'Constancia',
    title: 'Hábitos con tu mascota de racha',
    text: 'Un gecko nace y evoluciona con tu constancia. Ver tu racha viva te mantiene en el impulso.',
  },
  {
    accent: '#9e5dff',
    eyebrow: 'En la nube',
    title: 'Tu cuenta, en todos lados',
    text: 'Tus datos se sincronizan con tu cuenta y aparecen igual en el celular y en la compu.',
  },
];

const FEATURES = [
  { Icon: Sprout, title: 'Rutinas', text: 'Convierte acciones pequeñas en progreso constante.' },
  { Icon: BarChartBig, title: 'Hábitos', text: 'Mide tu avance real y mantené tu racha viva.' },
  { Icon: Files, title: 'Notas rápidas', text: 'Captura ideas al instante antes de olvidarlas.' },
  { Icon: CalendarRange, title: 'Calendario', text: 'Visualiza tu semana y prioriza lo importante.' },
  { Icon: Mic, title: 'IA por voz', text: 'Decí qué hacer y la IA crea la rutina por vos.' },
  { Icon: Bell, title: 'Recordatorios', text: 'Avisos a tu hora para que nada se te escape.' },
];

const FAQ = [
  {
    q: '¿Recallyah es solo otra app de tareas?',
    a: 'No. Recallyah conecta rutinas, hábitos, calendario y notas en un flujo diario unificado. En lugar de listas aisladas, trabajás con un sistema que ordena tu día con claridad.',
  },
  {
    q: '¿Qué diferencia hay entre rutinas y hábitos?',
    a: 'Las rutinas son bloques de acción (un plan de estudio o entrenamiento). Los hábitos son acciones pequeñas y repetidas que sostienen tu constancia — y hacen crecer tu mascota de racha.',
  },
  {
    q: '¿De verdad puedo crear cosas hablando?',
    a: 'Sí. Tocás el micrófono, decís qué hábito o rutina querés y la IA lo arma por vos. Vos revisás y guardás.',
  },
  {
    q: '¿Funciona en varios dispositivos?',
    a: 'Sí. Tu cuenta sincroniza todo en la nube, así que tus rutinas, hábitos y notas aparecen igual en el celular y en la computadora.',
  },
  {
    q: '¿Es complicado de usar?',
    a: 'No. Está diseñado para ser claro y minimalista desde el primer uso. Empezás con lo esencial y sumás estructura a tu ritmo.',
  },
  {
    q: '¿Mis datos están seguros?',
    a: 'Sí. Tu información se guarda en tu cuenta de forma privada; no se comparte con terceros y no usamos analítica ni publicidad.',
  },
];

const PLANS = [
  {
    tier: 'free',
    name: 'Gratis',
    price: '$0',
    summary: 'Para empezar a organizar tu día.',
    features: [
      'Workspace diario',
      'Hasta 3 rutinas activas',
      'Hasta 10 hábitos',
      'Calendario y recordatorios',
      'Notas rápidas',
    ],
    cta: 'Empezar gratis',
    disabled: false,
  },
  {
    tier: 'basic',
    name: 'Básico',
    price: '$0.99',
    badge: 'Precio especial para los primeros 100 usuarios',
    summary: 'Para quienes quieren crear más sistemas.',
    features: [
      'Todo lo del plan Gratis',
      'Hasta 10 rutinas activas',
      'Hasta 20 hábitos',
      'IA por voz sin límites',
      'Mejor organización de rutinas',
    ],
    cta: 'Obtener Básico',
    featured: true,
    disabled: false,
  },
  {
    tier: 'pro',
    name: 'Pro',
    price: '$3.99',
    badge: 'Próximamente',
    summary: 'Para usar Recallyah sin límites.',
    features: [
      'Todo lo del plan Básico',
      'Rutinas ilimitadas',
      'Hábitos ilimitados',
      'Acceso anticipado a funciones nuevas',
      'IA de organización avanzada',
    ],
    cta: 'Próximamente',
    disabled: true,
  },
];

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 34, filter: 'blur(8px)' },
  show: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
  },
};

function Reveal({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={fadeUp}
      initial={reduce ? false : 'hidden'}
      whileInView="show"
      viewport={{ once: true, amount: 0.25 }}
    >
      {children}
    </motion.div>
  );
}

// Captura de correo para la whitelist de la beta (POST /api/whitelist).
function WaitlistForm() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [msg, setMsg] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || state === 'loading') return;
    setState('loading');
    const r = await joinWhitelist(email.trim());
    setMsg(r.message);
    setState(r.ok ? 'done' : 'error');
  };

  if (state === 'done') {
    return (
      <div className="lp-wait lp-wait--done">
        <Check size={18} /> {msg}
      </div>
    );
  }

  return (
    <form className="lp-wait" onSubmit={submit} noValidate>
      <div className="lp-wait__row">
        <input
          type="email"
          inputMode="email"
          placeholder="tu@correo.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-label="Tu correo"
          required
        />
        <button type="submit" className="landing-btn landing-btn--gold" disabled={state === 'loading'}>
          {state === 'loading' ? 'Enviando…' : 'Unirme a la beta'}
        </button>
      </div>
      <div className={`lp-wait__msg ${state === 'error' ? 'show' : ''}`}>{msg || ' '}</div>
    </form>
  );
}

// Mockup del app (recreado en CSS, sin captura): pantalla de Hábitos con el
// gecko y un par de tarjetas. Da el "wow" visual del hero.
function PhoneMockup() {
  return (
    <motion.div
      className="lp-phone"
      aria-hidden="true"
      initial={{ opacity: 0, y: 40, rotate: -2 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ duration: 0.9, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="lp-phone__screen">
        <div className="lp-phone__notch" />
        <div className="lp-mock__h">Hábitos</div>
        <div className="lp-mock__pet">
          <img src={geckoImg} alt="" />
          <div className="lp-mock__petbar">
            <span style={{ width: '100%' }} />
          </div>
          <div className="lp-mock__petlabel">Princesa · Gecko 3/3 · Fase 3</div>
        </div>
        <div className="lp-mock__card">
          <span className="lp-mock__check on">
            <Check size={13} />
          </span>
          <div className="lp-mock__cardbody">
            <div className="lp-mock__title done">Meditar 10 min</div>
            <span className="lp-mock__tag" style={{ background: '#d8cef0', color: '#564487' }}>
              #mente
            </span>
          </div>
          <span className="lp-mock__flame">
            <Flame size={12} /> 8
          </span>
        </div>
        <div className="lp-mock__card">
          <span className="lp-mock__check" />
          <div className="lp-mock__cardbody">
            <div className="lp-mock__title">Correr al amanecer</div>
            <span className="lp-mock__tag" style={{ background: '#bfe3c8', color: '#2f6b46' }}>
              #salud
            </span>
          </div>
          <span className="lp-mock__flame">
            <Flame size={12} /> 5
          </span>
        </div>
      </div>
    </motion.div>
  );
}

export default function LandingPage() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [phrase, setPhrase] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Tema de scroll del landing (oculta scrollbar, fondo oscuro).
  useEffect(() => {
    document.body.classList.add('landing-scroll-theme');
    return () => document.body.classList.remove('landing-scroll-theme');
  }, []);

  // Rotación de la frase del hero.
  const phraseTimer = useRef<number | null>(null);
  useEffect(() => {
    phraseTimer.current = window.setInterval(() => {
      setPhrase((p) => (p + 1) % PHRASES.length);
    }, 3500);
    return () => {
      if (phraseTimer.current) window.clearInterval(phraseTimer.current);
    };
  }, []);

  const goAuth = () => navigate('/auth');
  const scrollTo = (id: string) =>
    document.getElementById(`landing-${id}`)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="landing-page">
      {/* Topbar */}
      <header className="landing-topbar">
        <button className="landing-topbar__brand" onClick={() => window.scrollTo({ top: 0 })}>
          <img src={logoUrl} alt="Recallyah" />
          <span>Recallyah</span>
        </button>
        <nav className="landing-topbar__nav">
          {NAV.map((n) => (
            <button key={n.id} onClick={() => scrollTo(n.id)}>
              {n.label}
            </button>
          ))}
        </nav>
        <div className="landing-topbar__actions">
          <button className="landing-topbar__signin" onClick={goAuth}>
            Iniciar sesión
          </button>
          <button className="landing-topbar__cta" onClick={goAuth}>
            Obtén Recallyah gratis
          </button>
        </div>
      </header>

      {/* Hero */}
      <section className="landing-hero">
        <div className="landing-hero__copy">
          <motion.div
            className="landing-hero__badge"
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <Sparkles size={14} /> Beta privada · sumate a la whitelist
          </motion.div>
          <motion.h1
            className="landing-hero__title"
            initial={reduce ? false : { opacity: 0, y: 30, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          >
            Menos ruido mental.
          </motion.h1>
          <div className="landing-hero__dynamic-wrap">
            <motion.span
              key={phrase}
              className="landing-hero__dynamic"
              initial={reduce ? false : { opacity: 0, y: 18, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              {PHRASES[phrase]}
            </motion.span>
          </div>
          <motion.p
            className="landing-hero__sub"
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15 }}
          >
            Rutinas, hábitos y notas en un solo sistema. Capturá en segundos —incluso hablando— y
            mirá tu progreso real. Dejanos tu correo y entrás cuando abramos.
          </motion.p>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.25 }}
          >
            <WaitlistForm />
            <button className="landing-hero__signin-link" onClick={goAuth}>
              ¿Ya tenés cuenta? Iniciá sesión
            </button>
          </motion.div>
        </div>
        <PhoneMockup />
      </section>

      {/* Sistema */}
      <section id="landing-sistema" className="landing-section landing-system">
        <Reveal className="landing-section__head">
          <h2>
            No es una lista, es un <span className="gold">sistema</span>.
          </h2>
          <p>Recallyah conecta lo que repetís con lo que hacés hoy.</p>
        </Reveal>
        <div className="landing-steps">
          {STEPS.map((s) => (
            <Reveal key={s.eyebrow} className="landing-step">
              <span className="landing-step__eyebrow" style={{ color: s.accent }}>
                {s.eyebrow}
              </span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              <span className="landing-step__bar" style={{ background: s.accent }} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* Beneficios / Features */}
      <section id="landing-beneficios" className="landing-section landing-features">
        <Reveal className="landing-section__head">
          <h2>
            Cuando tu <span className="gold">sistema trabaja por vos</span>
          </h2>
          <p>Automatizá tu organización y enfocate en ejecutar.</p>
        </Reveal>
        <div className="landing-features__grid">
          {FEATURES.map(({ Icon, title, text }, i) => (
            <motion.div
              key={title}
              className="landing-feature"
              variants={fadeUp}
              initial={reduce ? false : 'hidden'}
              whileInView="show"
              viewport={{ once: true, amount: 0.3 }}
              transition={{ delay: i * 0.06 }}
              whileHover={reduce ? undefined : { y: -8, scale: 1.02 }}
            >
              <span className="landing-feature__icon">
                <Icon size={22} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="landing-preguntas" className="landing-section landing-faq">
        <Reveal className="landing-section__head">
          <h2>Preguntas frecuentes</h2>
        </Reveal>
        <div className="landing-faq__list">
          {FAQ.map((f, i) => {
            const open = openFaq === i;
            return (
              <Reveal key={f.q} className="landing-faq__item-wrap">
                <button
                  className={`landing-faq__item ${open ? 'open' : ''}`}
                  onClick={() => setOpenFaq(open ? null : i)}
                >
                  <span className="landing-faq__q">{f.q}</span>
                  <ChevronRight className="landing-faq__chev" size={20} />
                </button>
                <div className={`landing-faq__a ${open ? 'open' : ''}`}>
                  <p>{f.a}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Precios */}
      <section id="landing-precios" className="landing-section landing-pricing">
        <Reveal className="landing-section__head">
          <h2>Planes de Recallyah</h2>
        </Reveal>
        <div className="landing-pricing__grid">
          {PLANS.map((p) => (
            <Reveal key={p.tier} className={`landing-plan tier--${p.tier} ${p.featured ? 'featured' : ''}`}>
              <div className="landing-plan__inner">
                {p.badge && <span className="landing-plan__badge">{p.badge}</span>}
                <div className="landing-plan__head">
                  <span className={`landing-plan__dot dot--${p.tier}`} />
                  <span className="landing-plan__name">{p.name}</span>
                </div>
                <div className="landing-plan__price">
                  {p.price} <span>/ mes</span>
                </div>
                <p className="landing-plan__summary">{p.summary}</p>
                <div className="landing-plan__includes">Incluye:</div>
                <ul className="landing-plan__features">
                  {p.features.map((f) => (
                    <li key={f}>
                      <Check size={15} /> {f}
                    </li>
                  ))}
                </ul>
                <button
                  className={`landing-btn ${p.featured ? 'landing-btn--gold' : 'landing-btn--ghost'}`}
                  onClick={goAuth}
                  disabled={p.disabled}
                >
                  {p.cta}
                </button>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* CTA final */}
      <section className="landing-section landing-cta">
        <Reveal className="landing-cta__inner">
          <h2>
            Sé de los <span className="gold">primeros</span> en entrar.
          </h2>
          <p>Dejanos tu correo y te avisamos apenas abramos la beta. Sin spam.</p>
          <div className="landing-cta__form">
            <WaitlistForm />
          </div>
        </Reveal>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <div className="landing-footer__top">
          <div className="landing-footer__brand">
            <div className="landing-footer__logo">
              <img src={logoUrl} alt="Recallyah" />
              <span>Recallyah</span>
            </div>
            <p>Un sistema claro para organizar tu día, reducir el ruido mental y ejecutar con enfoque.</p>
          </div>
          <div className="landing-footer__cols">
            <div>
              <h4>Producto</h4>
              <button onClick={() => scrollTo('sistema')}>¿Cómo funciona?</button>
              <button onClick={() => scrollTo('beneficios')}>Beneficios</button>
              <button onClick={() => scrollTo('precios')}>Planes</button>
              <button onClick={() => scrollTo('preguntas')}>Preguntas</button>
              <button onClick={() => navigate('/comparativas')}>Comparativa con otras apps</button>
              <button onClick={() => navigate('/blog')}>Blog</button>
            </div>
            <div>
              <h4>Legal</h4>
              <button onClick={() => navigate('/legal/terminos')}>Términos</button>
              <button onClick={() => navigate('/legal/privacidad')}>Privacidad</button>
            </div>
            <div>
              <h4>Cuenta</h4>
              <button onClick={goAuth}>Iniciar sesión</button>
              <button onClick={goAuth}>Empezar gratis</button>
            </div>
          </div>
        </div>
        <div className="landing-footer__bottom">
          © 2026 Recallyah. Todos los derechos reservados.
        </div>
      </footer>
    </div>
  );
}
