import { useLocation } from 'react-router-dom';
import i18n from '@/i18n/appI18n';

// Skeleton de carga CONSCIENTE DE LA RUTA y ESTRUCTURADO: cada sección calca la
// posición real de sus elementos (cabecera, lentes, tarjetas, FAB, zona de la
// mascota, grilla del mes, agenda…). Shell común (sidebar + FAB) + contenido por
// sección. Shimmer (.sk) + revelado en cascada (sk-rise por --i). Respeta el tema
// y prefers-reduced-motion.

function rise(i: number): React.CSSProperties {
  return { ['--i']: i } as React.CSSProperties;
}

// Cabecera común: título + subtítulo (índices 0 y 1).
function SkelHeader() {
  return (
    <header className="screen-header">
      <span className="sk skr-title sk-rise" style={rise(0)} />
      <span className="sk skr-sub sk-rise" style={rise(1)} />
    </header>
  );
}

// Tarjeta tipo rutina/hábito: check + texto + chips (+ heatmap opcional).
function SkelCard({ w, chips, heat, i }: { w: string; chips: number; heat?: boolean; i: number }) {
  return (
    <div className="swipe-wrap sk-rise" style={rise(i)}>
      <div className="card">
        <span className="sk skr-check" />
        <div className="card-body">
          <span className="sk skr-text" style={{ width: w }} />
          {chips > 0 && (
            <div className="card-meta">
              {Array.from({ length: chips }).map((_, k) => (
                <span key={k} className="sk skr-chip" style={{ width: k === 0 ? '3.4rem' : '2.4rem' }} />
              ))}
            </div>
          )}
          {heat && (
            <div className="skr-heat">
              {Array.from({ length: 14 }).map((_, k) => (
                <span key={k} className="skr-heatcell" />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// --- Rutinas: lentes + secciones por franja con tarjetas.
function RoutinesSkel() {
  const SECTIONS: { w: string; chips: number }[][] = [
    [
      { w: '62%', chips: 2 },
      { w: '72%', chips: 1 },
      { w: '50%', chips: 2 },
    ],
    [
      { w: '66%', chips: 1 },
      { w: '55%', chips: 0 },
    ],
  ];
  let i = 2;
  return (
    <>
      <SkelHeader />
      <div className="pills">
        {Array.from({ length: 5 }).map((_, n) => (
          <span key={n} className="sk skr-lens sk-rise" style={rise(i++)} />
        ))}
      </div>
      {SECTIONS.map((cards, si) => (
        <section className="daypart" key={si}>
          <h3 className="daypart-head">
            <span className="sk skr-dayhead sk-rise" style={rise(i++)} />
          </h3>
          <div className="routine-list">
            {cards.map((c, ci) => (
              <SkelCard key={ci} w={c.w} chips={c.chips} i={i++} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

// --- Hábitos: zona de mascota + tarjeta de progreso + lista con mini-heatmap.
function HabitsSkel() {
  const CARDS = ['64%', '52%', '70%'];
  let i = 2;
  return (
    <>
      <SkelHeader />
      {/* Zona protagonista de la mascota (nombre + escenario + dots de incubación). */}
      <section className="skr-petzone sk-rise" style={rise(i++)}>
        <span className="sk skr-petname" />
        <span className="sk skr-petstage" />
        <div className="skr-petdots">
          {Array.from({ length: 3 }).map((_, k) => (
            <span key={k} className="skr-petdot" />
          ))}
        </div>
      </section>
      {/* Tarjeta de progreso (anillo + stats). */}
      <div className="skr-progcard sk-rise" style={rise(i++)}>
        <span className="sk skr-ring" />
        <div className="skr-progstats">
          <span className="sk skr-line" style={{ width: '45%' }} />
          <span className="sk skr-line" style={{ width: '70%', height: '1.1rem' }} />
          <span className="sk skr-line" style={{ width: '55%' }} />
        </div>
      </div>
      <div className="routine-list">
        {CARDS.map((w, ci) => (
          <SkelCard key={ci} w={w} chips={2} heat i={i++} />
        ))}
      </div>
    </>
  );
}

// --- Notas: buscador + grupos con filas (punto + título + preview + tag).
function NotesSkel() {
  const GROUPS = [3, 2];
  let i = 2;
  return (
    <>
      <SkelHeader />
      <div className="sk skr-search sk-rise" style={rise(i++)} />
      {GROUPS.map((count, gi) => (
        <div className="skr-notegroup" key={gi}>
          <span className="sk skr-grouptitle sk-rise" style={rise(i++)} />
          {Array.from({ length: count }).map((_, ni) => (
            <div className="skr-note sk-rise" key={ni} style={rise(i++)}>
              <span className="skr-notedot" />
              <div className="skr-notebody">
                <span className="sk skr-noteline" style={{ width: '55%' }} />
                <span className="sk skr-noteline sub" style={{ width: '85%' }} />
                <span className="sk skr-chip" style={{ width: '3rem' }} />
              </div>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

// --- Calendario: barra de mes + días + grilla (6 semanas) + filtro + agenda.
const CAL_DOTS = new Set([3, 8, 12, 17, 23, 29, 34]); // celdas con evento (punto)

function CalendarSkel() {
  let i = 2;
  return (
    <>
      <div className="skr-monthbar">
        <span className="sk skr-monthtitle sk-rise" style={rise(i++)} />
        <div className="skr-monthnav">
          <span className="sk skr-navbtn sk-rise" style={rise(i++)} />
          <span className="sk skr-navbtn sk-rise" style={rise(i++)} />
        </div>
      </div>
      <div className="skr-weekrow">
        {Array.from({ length: 7 }).map((_, n) => (
          <span key={n} className="sk skr-weekcell sk-rise" style={rise(i++)} />
        ))}
      </div>
      <div className="skr-monthgrid">
        {Array.from({ length: 42 }).map((_, n) => (
          <span key={n} className="sk skr-daycell sk-rise" style={rise(6 + Math.floor(n / 7))}>
            {CAL_DOTS.has(n) && <span className="skr-daydot" />}
          </span>
        ))}
      </div>
      {/* Filtro por tipo (Todos / Rutinas / Hábitos / Eventos). */}
      <div className="skr-typefilter">
        {Array.from({ length: 4 }).map((_, n) => (
          <span key={n} className="sk skr-lens sk-rise" style={rise(13 + n)} />
        ))}
      </div>
      {/* Agenda del día seleccionado: título + barra + eventos. */}
      <div className="skr-agenda">
        <span className="sk skr-agendatitle sk-rise" style={rise(17)} />
        <span className="sk skr-agendabar sk-rise" style={rise(18)} />
        {['58%', '68%'].map((w, ci) => (
          <SkelCard key={ci} w={w} chips={1} i={19 + ci} />
        ))}
      </div>
    </>
  );
}

function pickSkel(pathname: string) {
  if (pathname.startsWith('/habitos')) return <HabitsSkel />;
  if (pathname.startsWith('/notas')) return <NotesSkel />;
  if (pathname.startsWith('/calendario')) return <CalendarSkel />;
  return <RoutinesSkel />;
}

// El FAB "+" solo existe en Rutinas y Notas.
function hasFab(pathname: string) {
  return pathname === '/' || pathname.startsWith('/notas');
}

export default function AppSkeleton() {
  const { pathname } = useLocation();
  return (
    <div className="app-skeleton" aria-busy="true" aria-label={i18n.t('common.cargando')}>
      <aside className="sk-sidebar" aria-hidden="true">
        <span className="sk sk-logo sk-rise" style={rise(0)} />
        <div className="sk-navgroup">
          {[1, 2, 3, 4].map((n) => (
            <span key={n} className="sk sk-navico sk-rise" style={rise(n)} />
          ))}
        </div>
        <span className="sk sk-navico sk-navico--bottom sk-rise" style={rise(5)} />
      </aside>

      <div className="screen" aria-hidden="true">
        {pickSkel(pathname)}
      </div>

      {hasFab(pathname) && <span className="sk skr-fab" aria-hidden="true" />}
    </div>
  );
}
