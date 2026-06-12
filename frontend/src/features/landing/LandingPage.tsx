import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  motion,
  useReducedMotion,
  useScroll,
  useMotionValueEvent,
  AnimatePresence,
  type Variants,
} from 'framer-motion';
import {
  Sprout,
  BarChartBig,
  Files,
  CalendarRange,
  Mic,
  Bell,
  ChevronRight,
  ChevronLeft,
  Check,
  Sparkles,
  Flame,
  Clock,
  Settings,
  Pin,
  Bold,
  Italic,
  Underline,
  List,
  Highlighter,
} from 'lucide-react';
import { joinWhitelist } from '@/data/whitelist';
// Ilustraciones del landing (WebP optimizados). El gecko de la medalla vive en
// la sección de Logro; el mockup del teléfono reusa la fase 3 en WebP liviano.
import geckoMedalla from '@/assets/landing/gecko-medalla.webp';
import geckoImg from '@/assets/landing/evo-fase3.webp';
// Gecko azul (lee) que asoma en la esquina inferior derecha de "Beneficios".
import geckoFeature from '@/assets/landing/gecko-feature.webp';
import './landing.css';

// Asset de public/ → se referencia por URL (no se importa como módulo).
const logoUrl = '/logo.png';

const NAV = [
  { id: 'sistema', label: '¿Cómo funciona?' },
  { id: 'beneficios', label: 'Beneficios' },
  { id: 'precios', label: 'Precios' },
  { id: 'preguntas', label: 'Preguntas' },
];

// Pasos de "No es otra lista de tareas" — timeline numerado, sin cajas.
const STEPS = [
  {
    accent: '#f6c453',
    title: 'Tirá todo acá',
    text: 'Rutinas, hábitos y notas en un solo lugar. O decilo en voz alta y la IA lo ordena por vos.',
  },
  {
    accent: '#3d95ff',
    title: 'Que se acomode solo',
    text: 'Tus rutinas caen solas en la semana, ordenadas por hora y día. No tenés que pensarlo.',
  },
  {
    accent: '#22c55e',
    title: 'Sé constante',
    text: 'Palomeás tu día y tu gecko crece. Ver la racha viva engancha más que cualquier alarma.',
  },
  {
    accent: '#9e5dff',
    title: 'Llevalo a todos lados',
    text: 'Tu cuenta sincroniza todo: lo que hacés en el celu aparece igual en la compu.',
  },
];

const FEATURES = [
  { Icon: Sprout, title: 'Rutinas', text: 'Lo que repetís, casi en piloto automático.' },
  { Icon: BarChartBig, title: 'Hábitos', text: 'Marcás el día y ves tu racha crecer.' },
  { Icon: Files, title: 'Notas', text: 'Anotá la idea antes de que se te escape.' },
  { Icon: CalendarRange, title: 'Calendario', text: 'Tu semana de un vistazo, sin lío.' },
  { Icon: Mic, title: 'IA por voz', text: 'Decilo y listo: la IA lo crea por vos.' },
  { Icon: Bell, title: 'Recordatorios', text: 'Un toque a tu hora para no olvidarte.' },
];

const FAQ = [
  {
    q: '¿Es otra app de tareas más?',
    a: 'No. Junta rutinas, hábitos, calendario y notas en un solo flujo. En vez de mil listas sueltas, un sistema simple que ordena tu día.',
  },
  {
    q: '¿Qué diferencia hay entre rutinas y hábitos?',
    a: 'Las rutinas son bloques de acción (estudiar, entrenar). Los hábitos son acciones chicas que repetís — y son las que hacen crecer a tu gecko.',
  },
  {
    q: '¿De verdad creo cosas hablando?',
    a: 'Sí. Tocás el micrófono, decís qué querés y la IA lo arma. Vos revisás y guardás. Listo.',
  },
  {
    q: '¿Qué es lo del gecko?',
    a: 'Tu mascota de racha. Nace de un huevo y evoluciona cuando sos constante. Si aflojás, te espera — sin dramas.',
  },
  {
    q: '¿Funciona en varios dispositivos?',
    a: 'Sí. Tu cuenta sincroniza todo en la nube: celular y compu siempre igual.',
  },
  {
    q: '¿Mis datos están seguros?',
    a: 'Sí. Se guardan en tu cuenta, de forma privada. No los compartimos ni usamos publicidad.',
  },
];

// Solo DOS planes: Free y Pro. Pro ($3.99) es EL plan, no algo futuro.
const PLANS = [
  {
    tier: 'free',
    name: 'Gratis',
    price: '$0',
    summary: 'Para arrancar y ordenar tu día.',
    features: [
      'Workspace diario',
      'Hasta 15 elementos (rutinas y hábitos)',
      'Calendario integrado',
      'IA por voz para crear',
      'Notas rápidas',
    ],
    cta: 'Empezar gratis',
    featured: false,
  },
  {
    tier: 'pro',
    name: 'Pro',
    price: '$3.99',
    badge: 'Precio especial para los primeros 100',
    summary: 'Recallyah sin límites.',
    features: [
      'Todo lo del plan Gratis',
      'Rutinas y hábitos ilimitados',
      'IA por voz sin límites',
      'Tu gecko a tope',
      'Acceso anticipado a lo nuevo',
    ],
    cta: 'Obtener Pro',
    featured: true,
  },
];

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 28, filter: 'blur(6px)' },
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

/* ============================================================================
   Pantallas de la app recreadas en CSS (fieles a las capturas reales) — se
   muestran dentro del teléfono del hero, una por cada paso del scroll. Cada
   una lleva su barra de tabs inferior, como en la app.
   ========================================================================== */
const TABS = [
  ['rutinas', Sprout, 'Rutinas'],
  ['habitos', BarChartBig, 'Hábitos'],
  ['notas', Files, 'Notas'],
  ['calendario', CalendarRange, 'Calendario'],
  ['ajustes', Settings, 'Ajustes'],
] as const;

function TabBar({ active }: { active: string }) {
  return (
    <div className="lp-tabbar">
      {TABS.map(([key, Icon, label]) => (
        <span key={key} className={`lp-tab ${active === key ? 'on' : ''}`}>
          <Icon size={15} />
          <i>{label}</i>
        </span>
      ))}
    </div>
  );
}

function RutinasScreen() {
  return (
    <div className="appscr">
      <div className="appscr__scroll">
        <div className="appscr__head">
          <div className="appscr__h">Hoy</div>
          <div className="appscr__sub">miércoles, 10 de junio</div>
        </div>
        <div className="appscr__filters">
          <span className="ascr-fchip on">Hoy</span>
          <span className="ascr-fchip">Semana</span>
          <span className="ascr-fchip">Horario</span>
          <span className="ascr-fchip">Libre</span>
        </div>
        <RoutineRow title="Tomar agua" time="8:00" tag={['#salud', '#f4a6b6', '#6e4b52']} habit />
        <RoutineRow title="Comer almuerzo" time="13:00" habit />
        <RoutineRow title="Comer sano" time="13:45" reminder="13:40" habit />
        <RoutineRow title="brazo al fallo" time="16:00" days="L M S" habit done />
      </div>
      <TabBar active="rutinas" />
    </div>
  );
}

function RoutineRow({
  title,
  time,
  reminder,
  tag,
  days,
  habit,
  done,
}: {
  title: string;
  time?: string;
  reminder?: string;
  tag?: [string, string, string];
  days?: string;
  habit?: boolean;
  done?: boolean;
}) {
  return (
    <div className="ascr-card">
      <span className={`ascr-check ${done ? 'on' : ''}`}>{done && <Check size={11} />}</span>
      <div className="ascr-cardbody">
        <div className={`ascr-title ${done ? 'done' : ''}`}>{title}</div>
        <div className="ascr-meta">
          {time && (
            <span className="ascr-time">
              <Clock size={10} /> {time}
            </span>
          )}
          {reminder && (
            <span className="ascr-time">
              <Bell size={10} /> {reminder}
            </span>
          )}
          {days && <span className="ascr-days">{days}</span>}
          {tag && (
            <span className="ascr-tag" style={{ background: tag[1], color: tag[2] }}>
              {tag[0]}
            </span>
          )}
          {habit && (
            <span className="ascr-habit">
              <Flame size={10} /> hábito
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function HabitosScreen() {
  return (
    <div className="appscr">
      <div className="appscr__scroll">
        <div className="appscr__head">
          <div className="appscr__h">Hábitos</div>
          <div className="appscr__sub">Lo que importa es la constancia.</div>
        </div>
        <div className="hb-pet">
          <span className="hb-petnav hb-petnav--l">
            <ChevronLeft size={13} />
          </span>
          <span className="hb-petnav hb-petnav--r">
            <ChevronRight size={13} />
          </span>
          <span className="hb-grid">
            <i />
            <i />
            <i />
            <i />
          </span>
          <div className="hb-petname">Ninja</div>
          <img className="hb-petimg" src={geckoImg} alt="" />
          <div className="hb-petmeta">Gecko 3/3 · Fase 3 · actual</div>
          <div className="hb-streak">
            <Flame size={11} /> 2 días en Recallyah
          </div>
          <div className="hb-phasebar">
            <span style={{ width: '100%' }} />
          </div>
          <div className="hb-phaselabel">FASE 3 · 270/270 PTS</div>
        </div>
        <div className="hb-progress">
          <span className="hb-ring">17%</span>
          <div className="hb-pinfo">
            <div className="hb-plabel">PROGRESO DE HOY</div>
            <div className="hb-pbig">1 de 6 hábitos</div>
            <div className="hb-prow">
              <Flame size={10} /> 6 rachas activas
            </div>
          </div>
        </div>
        <div className="ascr-card">
          <span className="ascr-check" />
          <div className="ascr-cardbody">
            <div className="ascr-title">Tomar agua</div>
            <div className="ascr-meta">
              <span className="ascr-habit">
                <Flame size={10} /> 130 días
              </span>
              <span className="ascr-tag" style={{ background: '#f4a6b6', color: '#6e4b52' }}>
                #salud
              </span>
            </div>
            <Heat />
          </div>
        </div>
      </div>
      <TabBar active="habitos" />
    </div>
  );
}

function Heat() {
  return (
    <div className="hb-heat">
      {Array.from({ length: 14 }).map((_, i) => (
        <span key={i} className={`hb-cell ${i < 12 ? 'on' : ''}`} />
      ))}
    </div>
  );
}

// Junio 2026 (el 1 cae lunes). La racha se dibuja como un "río" naranja
// continuo que une los días seguidos (1–7 y 8–10); el 13 queda como círculo
// solo. Hoy = 10 (chip blanco sobre el río). Eventos = puntito naranja en los
// días fuera del río.
type CalCell = { d: number; out?: boolean; today?: boolean; solo?: boolean; dot?: boolean };
type CalWeek = { river?: [number, number]; days: CalCell[] };
const CAL_WEEKS: CalWeek[] = [
  {
    river: [1, 7],
    days: [{ d: 1 }, { d: 2 }, { d: 3 }, { d: 4 }, { d: 5 }, { d: 6 }, { d: 7 }],
  },
  {
    river: [1, 3],
    days: [{ d: 8 }, { d: 9 }, { d: 10, today: true }, { d: 11 }, { d: 12 }, { d: 13, solo: true }, { d: 14 }],
  },
  { days: [{ d: 15, dot: true }, { d: 16 }, { d: 17, dot: true }, { d: 18 }, { d: 19 }, { d: 20, dot: true }, { d: 21 }] },
  { days: [{ d: 22, dot: true }, { d: 23 }, { d: 24, dot: true }, { d: 25 }, { d: 26 }, { d: 27, dot: true }, { d: 28 }] },
  {
    days: [
      { d: 29, dot: true },
      { d: 30 },
      { d: 1, out: true, dot: true },
      { d: 2, out: true },
      { d: 3, out: true },
      { d: 4, out: true, dot: true },
      { d: 5, out: true },
    ],
  },
];

function CalendarioScreen() {
  return (
    <div className="appscr">
      <div className="appscr__scroll">
        <div className="appscr__head">
          <div className="appscr__h">Calendario</div>
        </div>
        <div className="mc-nav">
          <ChevronLeft size={13} /> <span>Junio de 2026</span> <ChevronRight size={13} />
        </div>
        <div className="mc-wd">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="mc-grid">
          {CAL_WEEKS.map((w, wi) => (
            <div className="mc-week" key={wi}>
              {w.river && (
                <div
                  className="mc-river"
                  style={{
                    gridRow: 1,
                    gridColumn: `${w.river[0]} / span ${w.river[1]}`,
                    alignSelf: 'center',
                    height: '1.3rem',
                    background: '#f59e42',
                    borderRadius: '999px',
                  }}
                />
              )}
              {w.days.map((c, ci) => {
                const onRiver = !!w.river && ci < w.river[0] - 1 + w.river[1] && ci >= w.river[0] - 1;
                return (
                  <span
                    key={ci}
                    className={`mc-cell ${onRiver ? 'mc-river-day' : ''} ${c.out ? 'mc-out' : ''}`}
                    style={{ gridRow: 1, gridColumn: ci + 1, position: 'relative', zIndex: 1 }}
                  >
                    <span
                      className={`mc-num ${c.today ? 'mc-today-chip' : ''} ${c.solo ? 'mc-river-solo' : ''}`}
                      style={
                        c.today
                          ? { background: '#fff', color: '#b4670f' }
                          : c.solo
                            ? { background: '#f59e42', color: '#fff' }
                            : onRiver
                              ? { color: '#fff' }
                              : undefined
                      }
                    >
                      {c.d}
                    </span>
                    {c.dot && (
                      <span className="mc-marks">
                        <span className="mc-dot" />
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        <div className="mc-tags">
          <span className="ascr-fchip on">Todos</span>
          <span className="mc-tag" style={{ background: '#f4a6b6', color: '#6e4b52' }}>
            #salud
          </span>
          <span className="mc-tag" style={{ background: '#9fd9bf', color: '#486256' }}>
            #trabajo
          </span>
        </div>
        <div className="appscr__h2">miércoles, 10 de junio</div>
        <div className="ascr-card">
          <span className="ascr-check on">
            <Check size={11} />
          </span>
          <div className="ascr-cardbody">
            <div className="ascr-title done">brazo al fallo</div>
            <div className="ascr-meta">
              <span className="ascr-time">
                <Clock size={10} /> 16:00
              </span>
              <span className="ascr-habit">
                <Flame size={10} /> hábito
              </span>
            </div>
            <div className="ascr-repeat">se repite lun, mié y sáb</div>
          </div>
        </div>
      </div>
      <TabBar active="calendario" />
    </div>
  );
}

const NOTE_COLORS = ['#ef4444', '#22c55e', '#3b82f6', '#f6c453', '#9e5dff'];

function NotasScreen() {
  return (
    <div className="appscr">
      <div className="appscr__scroll">
        <div className="note-top">
          <ChevronLeft size={15} />
          <Pin size={13} />
        </div>
        <div className="note-ago">Ahora</div>
        <div className="note-toolbar">
          <span className="note-h1btn">H1</span>
          <Bold size={11} />
          <Italic size={11} />
          <Underline size={11} />
          <List size={11} />
          <Highlighter size={11} />
          <span className="note-tdiv" />
          {NOTE_COLORS.map((c) => (
            <span key={c} className="note-color" style={{ background: c }} />
          ))}
          <span className="note-color note-color--a">A</span>
        </div>
        <div className="note-h1">
          haz la vida más simple con <span className="note-brand">Recallyah</span>
        </div>
        <div className="note-tagchip">#simple</div>
      </div>
      <TabBar active="notas" />
    </div>
  );
}

// Los 4 momentos del scroll: pantalla + copy que la explica.
const SCREENS = [
  {
    key: 'rutinas',
    eyebrow: 'Rutinas',
    title: 'Tu día, claro.',
    text: 'Todo lo de hoy en una lista simple. Lo decís y la IA lo arma; vos palomeás y listo.',
    Screen: RutinasScreen,
  },
  {
    key: 'habitos',
    eyebrow: 'Hábitos',
    title: 'Sé constante.',
    text: 'Marcá tus hábitos y mirá tu racha crecer. Un gecko evoluciona con tu constancia.',
    Screen: HabitosScreen,
  },
  {
    key: 'calendario',
    eyebrow: 'Calendario',
    title: 'Tu semana, de un vistazo.',
    text: 'Mirá qué se viene y qué ya cumpliste. Tu mes entero, sin perderte.',
    Screen: CalendarioScreen,
  },
  {
    key: 'notas',
    eyebrow: 'Notas',
    title: 'Anotá antes de olvidarlo.',
    text: 'Capturá ideas al instante, con markdown si querés. Antes de que se te escapen.',
    Screen: NotasScreen,
  },
];

// Marco del teléfono con TODAS las pantallas superpuestas; se hace crossfade a
// la activa. `floating` activa el leve flote 3D (solo en modo sticky).
function PhoneFrame({ active, floating }: { active: number; floating?: boolean }) {
  return (
    <div className="lp-stage">
      <div className={`lp-phone ${floating ? 'lp-phone--float' : ''}`}>
        <div className="lp-phone__screen">
          <div className="lp-phone__notch" />
          {SCREENS.map((s, i) => (
            <div key={s.key} className={`lp-screen ${active === i ? 'is-active' : ''}`}>
              <s.Screen />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ESCRITORIO: teléfono sticky mientras el copy + la pantalla cambian con el
// scroll (estilo Apple). El badge y el formulario quedan fijos como ancla.
function StickyShowcase({ reduce, goAuth }: { reduce: boolean | null; goAuth: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const i = Math.min(SCREENS.length - 1, Math.max(0, Math.floor(v * SCREENS.length)));
    setActive(i);
  });
  const step = SCREENS[active];

  return (
    <section className="landing-hero landing-hero--sticky" ref={ref}>
      <div className="lp-show__track">
        <div className="lp-show__sticky">
          <div className="landing-hero__copy">
            <motion.div
              className="landing-hero__badge"
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <Sparkles size={14} /> Beta privada · entrás por la whitelist
            </motion.div>

            <div className="lp-show__textwrap">
              <AnimatePresence mode="wait">
                <motion.div
                  key={step.key}
                  initial={reduce ? false : { opacity: 0, y: 16, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={reduce ? undefined : { opacity: 0, y: -12, filter: 'blur(6px)' }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span className="lp-show__eyebrow gold">{step.eyebrow}</span>
                  <h1 className="landing-hero__title">{step.title}</h1>
                  <p className="landing-hero__sub">{step.text}</p>
                </motion.div>
              </AnimatePresence>
            </div>

            <WaitlistForm />
            <div className="lp-show__bottom">
              <button className="landing-hero__signin-link" onClick={goAuth}>
                ¿Ya tenés cuenta? Iniciá sesión
              </button>
              <div className="lp-show__dots">
                {SCREENS.map((s, i) => (
                  <span key={s.key} className={`lp-show__dot ${active === i ? 'on' : ''}`} />
                ))}
              </div>
            </div>
          </div>

          <PhoneFrame active={active} floating={!reduce} />
        </div>
      </div>
    </section>
  );
}

// MÓVIL / reduced-motion: UN solo teléfono + selector para recorrer las
// pantallas (antes había 4 mockups apilados, que en móvil se veían cargados).
function StackedShowcase({ reduce, goAuth }: { reduce: boolean | null; goAuth: () => void }) {
  const [active, setActive] = useState(0);
  const step = SCREENS[active];

  // El mockup avanza solo cada ~3.5 s. Al tocar una pestaña, `active` cambia y
  // el timer se reinicia (timeout keyed por `active`), así el manual manda y se
  // toma su tiempo. Respeta reduced-motion (ahí no auto-avanza).
  useEffect(() => {
    if (reduce) return;
    const id = setTimeout(() => setActive((a) => (a + 1) % SCREENS.length), 3500);
    return () => clearTimeout(id);
  }, [active, reduce]);

  return (
    <section className="landing-hero landing-hero--stacked">
      <div className="lp-lead">
        <div className="landing-hero__badge">
          <Sparkles size={14} /> Beta privada · entrás por la whitelist
        </div>
        <h1 className="landing-hero__title">Hacé simple tu día.</h1>
        <p className="landing-hero__sub">
          Rutinas, hábitos y notas en una sola app — sin abrir mil pestañas. Lo decís y la IA lo
          arma, y un gecko crece cuando sos constante.
        </p>
        <WaitlistForm />
        <button className="landing-hero__signin-link" onClick={goAuth}>
          ¿Ya tenés cuenta? Iniciá sesión
        </button>
      </div>

      <div className="lp-msShow">
        {/* En celular las frases van ANTES del mockup: selector + copy y luego el teléfono. */}
        <div className="lp-msShow__seg" role="tablist" aria-label="Pantallas de la app">
          {SCREENS.map((s, i) => (
            <button
              key={s.key}
              role="tab"
              aria-selected={active === i}
              className={`lp-msShow__tab ${active === i ? 'on' : ''}`}
              onClick={() => setActive(i)}
            >
              {s.eyebrow}
            </button>
          ))}
        </div>

        <div className="lp-msShow__copy">
          <AnimatePresence mode="wait">
            <motion.div
              key={step.key}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <h2 className="lp-stack__title">{step.title}</h2>
              <p className="lp-stack__text">{step.text}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        <PhoneFrame active={active} />
      </div>
    </section>
  );
}

// Logro / constancia: el gecko de la medalla de oro.
function Logro() {
  return (
    <section className="landing-section landing-logro">
      <Reveal className="landing-logro__inner">
        <div className="landing-logro__art">
          <img src={geckoMedalla} alt="Gecko de Recallyah con una medalla de oro" loading="lazy" />
        </div>
        <div className="landing-logro__copy">
          <span className="lp-show__eyebrow gold">Constancia</span>
          <h2>
            Cada día cuenta. <span className="gold">Y se siente.</span>
          </h2>
          <p>
            Palomeás, suena el check verde, un golpecito de dopamina y tu gecko festeja. Lo justo para
            tener ganas de volver mañana — sin presión ni culpa.
          </p>
        </div>
      </Reveal>
    </section>
  );
}

export default function LandingPage() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Modo sticky solo en escritorio y sin reduced-motion; si no, apilado.
  // Init síncrono para no parpadear apilado→sticky en la primera carga.
  const [desktop, setDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 901px)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 901px)');
    const sync = () => setDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  const sticky = desktop && !reduce;

  // Tema de scroll del landing (oculta scrollbar, fondo oscuro).
  useEffect(() => {
    document.body.classList.add('landing-scroll-theme');
    return () => document.body.classList.remove('landing-scroll-theme');
  }, []);

  const goAuth = () => navigate('/auth');
  const scrollTo = (id: string) =>
    document.getElementById(`landing-${id}`)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="landing-page">
      {/* Topbar */}
      <header className="landing-topbar">
        <button className="landing-topbar__brand" onClick={() => window.scrollTo({ top: 0 })}>
          <img src={logoUrl} alt="" />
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
            Empezar gratis
          </button>
        </div>
      </header>

      {/* Hero (showcase de pantallas: sticky en escritorio, apilado en móvil) */}
      {sticky ? (
        <StickyShowcase reduce={reduce} goAuth={goAuth} />
      ) : (
        <StackedShowcase reduce={reduce} goAuth={goAuth} />
      )}

      {/* Sistema */}
      <section id="landing-sistema" className="landing-section landing-system">
        <Reveal className="landing-section__head">
          <h2>
            No es otra <span className="gold">lista de tareas</span>.
          </h2>
          <p>Es un sistema simple que conecta lo que repetís con lo que hacés hoy.</p>
        </Reveal>
        <div className="landing-steps">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} className="landing-step">
              <span className="landing-step__num" style={{ color: s.accent }}>
                {String(i + 1).padStart(2, '0')}
              </span>
              <div className="landing-step__body">
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Beneficios / Features */}
      <section id="landing-beneficios" className="landing-section landing-features">
        <Reveal className="landing-section__head">
          <h2>
            Todo lo que necesitás. <span className="gold">Nada que estorbe.</span>
          </h2>
          <p>Seis cosas simples que hacen el trabajo pesado por vos.</p>
        </Reveal>
        <div className="landing-features__grid">
          {/* Tarjeta protagonista: el gecko azul, grande. */}
          <motion.div
            className="landing-features__gecko-card"
            variants={fadeUp}
            initial={reduce ? false : 'hidden'}
            whileInView="show"
            viewport={{ once: true, amount: 0.3 }}
          >
            <span className="landing-features__gecko-tag">Tu compañero de hábitos</span>
            <img
              className="landing-features__gecko"
              src={geckoFeature}
              alt="El gecko de Recallyah"
              draggable={false}
              loading="lazy"
            />
          </motion.div>
          {FEATURES.map(({ Icon, title, text }, i) => (
            <motion.div
              key={title}
              className="landing-feature"
              variants={fadeUp}
              initial={reduce ? false : 'hidden'}
              whileInView="show"
              viewport={{ once: true, amount: 0.3 }}
              transition={{ delay: i * 0.05 }}
            >
              <span className="landing-feature__icon">
                <Icon size={20} />
              </span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Logro / constancia (gecko de la medalla) */}
      <Logro />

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
          <h2>
            Un plan simple. <span className="gold">Sin sorpresas.</span>
          </h2>
          <p>Empezá gratis. Subí a Pro cuando quieras todo sin límites.</p>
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
          <p>Dejanos tu correo y te avisamos apenas abramos la beta. Cero spam.</p>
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
              <img src={logoUrl} alt="" />
              <span>Recallyah</span>
            </div>
            <p>Una app simple para ordenar tu día, ser constante y hacer crecer tu gecko.</p>
          </div>
          <div className="landing-footer__cols">
            <div>
              <h4>Producto</h4>
              <button onClick={() => scrollTo('sistema')}>¿Cómo funciona?</button>
              <button onClick={() => scrollTo('beneficios')}>Beneficios</button>
              <button onClick={() => scrollTo('precios')}>Precios</button>
              <button onClick={() => scrollTo('preguntas')}>Preguntas</button>
            </div>
            <div>
              <h4>Legal</h4>
              <button onClick={() => navigate('/legal/terminos')}>Términos</button>
              <button onClick={() => navigate('/legal/privacidad')}>Privacidad</button>
              <button onClick={() => navigate('/legal/reembolsos')}>Reembolsos</button>
            </div>
            <div>
              <h4>Cuenta</h4>
              <button onClick={goAuth}>Iniciar sesión</button>
              <button onClick={goAuth}>Empezar gratis</button>
            </div>
          </div>
        </div>
        <div className="landing-footer__bottom">© 2026 Recallyah. Todos los derechos reservados.</div>
      </footer>
    </div>
  );
}
