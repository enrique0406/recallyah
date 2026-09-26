import { useEffect, useState, type ReactNode } from 'react';
import { trackStory } from './storyApi';
import './story.css';

const SHOTS = Array.from({ length: 12 }, (_, i) =>
  `/historia/shot-${String(i + 1).padStart(2, '0')}.png`,
);

type Q = {
  id: string;
  prompt: string;
  options: string[];
  other?: boolean;
};

const QUESTIONS: Q[] = [
  {
    id: 'q1',
    prompt:
      '¿Hay algo que llevás mucho tiempo queriendo hacer, pero todavía no has dado el primer paso?',
    options: [
      'Sí, y sé exactamente qué quiero hacer.',
      'Sí, pero todavía no sé por dónde empezar.',
      'Tengo varias ideas, pero nunca me decido por una.',
      'No, pero hay algo que me gustaría intentar algún día.',
    ],
  },
  {
    id: 'q2',
    prompt: '¿Cuántas veces estás dispuesto a fallar antes de aceptar que algo no es para vos?',
    options: [
      'Una vez me basta.',
      'Varias veces, si todavía veo una posibilidad.',
      'No sé, depende de cuánto me importe.',
      'No creo que el número de fracasos sea lo importante.',
    ],
  },
  {
    id: 'q3',
    prompt:
      '¿Alguna vez has dejado de lado algo que te importaba porque sentías que estabas dejando de lado tu propia vida?',
    options: [
      'Sí, y creo que necesitaba hacerlo.',
      'Sí, pero me costó mucho tomar la decisión.',
      'No, normalmente sigo insistiendo aunque me esté afectando.',
      'Nunca me había puesto a pensarlo de esa manera.',
    ],
  },
  {
    id: 'q4',
    prompt:
      '¿Qué pasa si durante ocho meses le dedicás tiempo a algo que realmente te importa y, al final, no conseguiste lo que esperabas?',
    options: [
      'Sentiría que desperdicié todo ese tiempo.',
      'Me frustraría, pero intentaría descubrir qué salió mal.',
      'Aunque no haya conseguido el resultado, sentiría que aprendí algo.',
      'Probablemente dejaría ese proyecto y empezaría algo diferente.',
    ],
  },
  {
    id: 'q5',
    prompt: '¿Comprarías algo simplemente porque a la persona que lo creó le parece increíble?',
    options: [
      'Sí, si confío en la persona.',
      'No, primero necesito ver qué me ofrece.',
      'Depende de cuánto cueste.',
      'Tendría que probarlo antes.',
    ],
  },
  {
    id: 'q6',
    prompt: 'Después de conocer a los cinco personajes, ¿con cuál sentís que te identificás más?',
    options: [
      'Memo — Me gusta ayudar y compartir lo que sé.',
      'Miel — Prefiero pensar las cosas antes de actuar.',
      'Chispa — Tengo energía y trato de motivar a los demás.',
      'Coral — Soy activo, fuerte y me gusta esforzarme.',
      'Roxi — Soy cuidadoso y suelo pensar en los demás y en lo que viene.',
    ],
    other: true,
  },
];

function loadAnswers(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem('recallyah-historia') || '{}');
  } catch {
    return {};
  }
}

function isAnswered(value: string | undefined) {
  if (!value) return false;
  if (value.startsWith('otro:')) return value.slice(5).trim().length > 0;
  return true;
}

function Question({
  q,
  onPick,
}: {
  q: Q;
  onPick: (id: string, value: string) => void;
}) {
  const [other, setOther] = useState('');
  const [chosen, setChosen] = useState('');
  const [leaving, setLeaving] = useState(false);

  function choose(value: string) {
    if (leaving || !isAnswered(value)) return;
    setChosen(value);
    setLeaving(true);
    window.setTimeout(() => onPick(q.id, value), 520);
  }

  return (
    <div className={leaving ? 'story-q is-leaving' : 'story-q'}>
      <p>{q.prompt}</p>
      <div className="story-options">
        {q.options.map((opt) => (
          <button
            key={opt}
            type="button"
            className={chosen === opt ? 'is-on' : ''}
            onClick={() => choose(opt)}
          >
            {opt}
          </button>
        ))}
        {q.other && (
          <div>
            <button
              type="button"
              className={chosen.startsWith('otro:') ? 'is-on' : ''}
              onClick={() => choose(`otro:${other}`)}
            >
              Ninguno — me identifico más con otra cosa
            </button>
            <input
              value={other}
              placeholder="Escribí con quién"
              onChange={(e) => setOther(e.target.value)}
            />
          </div>
        )}
      </div>
      <p className="story-note">Queda guardado solo en este navegador. Nadie más lo ve.</p>
    </div>
  );
}

function P({ children }: { children: ReactNode }) {
  return <p>{children}</p>;
}

function Mark({ children }: { children: string }) {
  return <span className="marker">{children}</span>;
}

const ASIDES: Record<string, string[]> = {
  q1: [
    'Yo también sabía qué quería. Igual no sabía cómo.',
    'Ahí estaba yo. Sin mapa, pero con ganas.',
    'Yo también coleccionaba ideas. Elegí una y me equivoqué tres veces.',
    'Ese «algún día» se me hizo meses. Empezá chiquito.',
  ],
  q2: [
    'Una vez me hubiera bastado. Igual fueron cuatro intentos.',
    'Eso. Si todavía ves una chance, seguí.',
    'A mí me importaba tanto que no supe parar a tiempo.',
    'El número no importa. Importa si aprendés algo.',
  ],
  q3: [
    'Yo también lo necesitaba. Esos dos meses me salvaron.',
    'Me costó. Sentía que estaba traicionando la idea.',
    'Cuidado con eso. Yo insistí hasta quedarme sin vida social.',
    'Pensalo. El proyecto no vale si te apaga.',
  ],
  q4: [
    'Yo sentí eso. Después entendí que el tiempo no se fue: me enseñó.',
    'Eso hice. Y lo que salió mal era que nadie entendía la app.',
    'Eso es lo que más se acerca a lo que me pasó.',
    'Estuve a punto. Volví a la misma idea, pero de otra forma.',
  ],
  q5: [
    'Gracias, pero no. Si no te sirve, no la compres.',
    'Exacto. Por eso tuve que volver a construirla.',
    'El precio no salva un producto que no se entiende.',
    'Probarlo es lo mínimo. Si al abrirla no sabés qué hacer, ya fallé.',
  ],
  q6: [
    'Memo es el que más se parece a cómo quiero tratar a la gente.',
    'Miel piensa antes. Yo a veces lo necesitaba más.',
    'Chispa es el que me levantaba cuando el código se rompía.',
    'Coral aguanta. Cuidado con no pedir ayuda, como yo.',
    'Roxi cuida a todos. Acordate de cuidarte también.',
    'Está bien. No tenés que encajar en uno. Los geckos son distintos, como vos.',
  ],
};

function asideFor(id: string, value: string) {
  const lines = ASIDES[id];
  if (!lines) return '';
  if (value.startsWith('otro:')) return lines[lines.length - 1];
  const q = QUESTIONS.find((item) => item.id === id);
  const index = q?.options.indexOf(value) ?? -1;
  return lines[index] ?? '';
}

function Aside({ id, value }: { id: string; value: string }) {
  const text = asideFor(id, value);
  if (!text) return null;
  return <p className="story-aside">{text}</p>;
}

function Pull({ children }: { children: ReactNode }) {
  return <p className="story-pull">{children}</p>;
}

export default function StoryPage() {
  const [zoom, setZoom] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [fresh, setFresh] = useState<string | null>(null);
  const q = Object.fromEntries(QUESTIONS.map((item) => [item.id, item]));

  useEffect(() => {
    setAnswers(loadAnswers());
  }, []);

  useEffect(() => {
    document.documentElement.classList.add('story-scroll');
    return () => document.documentElement.classList.remove('story-scroll');
  }, []);

  useEffect(() => {
    const saved = loadAnswers();
    if (sessionStorage.getItem('recallyah-historia-synced')) return;
    sessionStorage.setItem('recallyah-historia-synced', '1');
    trackStory('page_view');
    trackStory('reached_chapter', { chapter: 2 });
    for (const [id, value] of Object.entries(saved)) {
      if (isAnswered(value)) trackStory('answer', { questionId: id, value });
    }
    if (isAnswered(saved.q1)) trackStory('continued_reading');
    if (isAnswered(saved.q6)) trackStory('finished_chapter', { chapter: 2 });
  }, []);

  function pick(id: string, value: string) {
    const next = { ...answers, [id]: value };
    localStorage.setItem('recallyah-historia', JSON.stringify(next));
    setAnswers(next);
    setFresh(id);
    if (!isAnswered(value)) return;
    trackStory('answer', { questionId: id, value });
    if (id === 'q1') trackStory('continued_reading');
    if (id === 'q6') trackStory('finished_chapter', { chapter: 2 });
  }

  const open = {
    q1: isAnswered(answers.q1),
    q2: isAnswered(answers.q2),
    q3: isAnswered(answers.q3),
    q4: isAnswered(answers.q4),
    q5: isAnswered(answers.q5),
  };

  return (
    <div className="story">
      <nav className="story-nav">
        <span className="story-brand">
          <img src="/logo.png" alt="" width={32} height={32} />
          Recallyah
        </span>
        <div className="story-stores">
          <a
            className="story-app"
            href="https://apps.apple.com/app/id6794951200"
            target="_blank"
            rel="noreferrer"
          >
            App Store
          </a>
          <a
            className="story-app"
            href="https://play.google.com/store/apps/details?id=com.recallyah.app"
            target="_blank"
            rel="noreferrer"
          >
            Play Store
          </a>
        </div>
      </nav>
      <main className="story-wrap">
        <p className="story-lead" style={{ marginBottom: 0 }}>
          Un libro corto, aparte de la app
        </p>
        <h1 className="story-title">
          <img src="/logo.png" alt="" />
          <span>
            Un poco de <span className="marker">mi vida</span>
          </span>
        </h1>
        <p className="story-lead">
          Este libro empieza en el capítulo 2. El 1 sigue cerrado hasta que esté listo.
        </p>

        <article className="story-locked">
          <div className="story-locked-blur" aria-hidden="true">
            <p>Una infancia, una familia y preguntas que todavía no quiero contar en voz alta.</p>
          </div>
          <div className="story-lock">
            <span className="story-lock-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="28" height="28">
                <rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
            </span>
            <span className="story-num">Capítulo 1</span>
            <h2>Vida personal</h2>
            <p>Bloqueado hasta que esté listo.</p>
          </div>
        </article>

        <section className="story-prose">
          <P>
            Hola, bienvenido al capítulo 2 de Un poco sobre mi vida. Como podés ver, el capítulo 1 todavía está bloqueado, y precisamente es porque aún no estoy listo para revelarlo, ya que habla un poco más a fondo de cómo es mi vida y de algunas cosas por las que he pasado. Así que sí, este libro empieza desde el capítulo 2, y cuando esté listo voy a lanzar el capítulo 1.
          </P>
          <P>
            En este capítulo voy a hablar sobre cómo empezó la idea de Recallyah y todo lo que me ha enseñado a lo largo de mis 18 años. También quiero contar todo el proceso que pasé para llevar una idea que tenía en la cabeza hasta convertirla en una aplicación disponible en la App Store y Google Play. Tal vez esta experiencia pueda ayudarte a vos a empezar ese proyecto que llevás proponiendo desde hace mucho rato. Hice este capítulo con el fin de explicar todo el proceso que pasé, incluyendo los errores, los fracasos, las cosas que no entendía y todo lo que fui aprendiendo mientras intentaba sacar adelante Recallyah.
          </P>
          <P>
            Espero poder generar alguna motivación en vos, o al menos que este capítulo te haga repensar alguna idea que llevás dando vueltas desde hace mucho tiempo.
          </P>
          <P>Y ahora sí, antes de contarte cómo empezó todo, quiero hacerte una pregunta:</P>
          <P>
            ¿Qué harías vos si tuvieras una idea que realmente querés convertir en algo, pero no tenés ni idea de cómo empezar?
          </P>

          <P>
            Bueno, empecé a investigar sobre lenguajes de programación como Python y JavaScript, y poco a poco fui entrando en el mundo tecnológico. Durante finales del 2024 aprendí principalmente viendo videos en YouTube, y había algo que me daba muchísima curiosidad: cómo se podía desarrollar un SaaS.
          </P>
          <P>
            Un SaaS, explicado de manera sencilla, es un software que ofrece un servicio a cambio de dinero, normalmente mediante una suscripción. Un ejemplo puede ser Netflix o Spotify: pagás un plan determinado para poder ver series, películas o escuchar música. Y de aquí nació mi primer proyecto.
          </P>
          {!open.q1 && <Question q={q.q1} onPick={pick} />}
          {open.q1 && (
            <div className={fresh === 'q1' ? 'story-reveal' : undefined}>
          <Aside id="q1" value={answers.q1 || ''} />
          <P>
            Quería crear una aplicación de hábitos. La idea se me vino a la mente porque me parecía un tema bastante genérico: no necesitaba ser un experto en una profesión específica ni tener conocimientos especializados para intentar crear algo relacionado con los hábitos. Así que empecé con la idea de que las personas pudieran organizar su vida utilizando mi aplicación.
          </P>
          <P>Y seguramente en este punto se estarán preguntando:</P>
          <P>¿Cómo carajos va a diseñar una aplicación si apenas sabe usar Python?</P>
          <P>La verdad, yo también me lo pregunté muchas veces.</P>
          <P>
            En ese momento todavía no era tan fan de la inteligencia artificial como lo soy ahora, así que decidí ponerme manos a la obra y buscar una forma de empezar. Encontré una manera de hacerlo utilizando GitHub Copilot. Aproveché uno de sus planes (en sus tiempos el plan estudiantil era gratuito), aunque no era algo muy bueno que digamos, al menos servía para algo y me la jugué intentando crear la primera versión de mi aplicación.
          </P>
          <P>
            Claro, como tampoco sabía nada de arquitectura de software, <Mark>los primeros tres proyectos que hice fueron un rotundo fracaso</Mark>.
          </P>
          {!open.q2 && <Question q={q.q2} onPick={pick} />}
            </div>
          )}
          {open.q2 && (
            <div className={fresh === 'q2' ? 'story-reveal' : undefined}>
          <Aside id="q2" value={answers.q2 || ''} />
          <P>
            Al principio estaba completamente perdido. Me ponía a ver tutoriales de cómo descargar extensiones, cómo usar un editor de código, qué lenguaje aprender, qué stack usar y prácticamente cualquier cosa que apareciera relacionada con programación.
          </P>
          <P>
            Un stack, para explicarlo de una manera sencilla, es básicamente la combinación de tecnologías que se utilizan para construir una aplicación. Es como construir una casa: necesitás diferentes materiales y herramientas para hacer las paredes, la electricidad, las tuberías, etc. En una aplicación pasa algo parecido; utilizás diferentes lenguajes, frameworks, bases de datos y otras tecnologías para construirla.
          </P>
          <P>
            El problema era que yo no tenía ni idea de qué estaba haciendo. Veía que alguien utilizaba una tecnología y pensaba: “Bueno, entonces yo también tengo que usar eso”. Después encontraba otra y pensaba lo mismo. Probaba un lenguaje, luego otro framework, cambiaba de editor, instalaba extensiones y terminaba con un montón de cosas que realmente no entendía. Y claro, los proyectos terminaban saliendo mal.
          </P>
          <P>
            Pero en ese momento ni siquiera sabía exactamente por qué fracasaban. Simplemente sabía que algo no funcionaba. Como era completamente nuevo en esto, en lugar de dejarlo ahí, empecé a investigar cada vez más. Si algo no entendía, buscaba qué significaba. Si algo se rompía, intentaba averiguar por qué. Probaba una cosa, fallaba, cambiaba algo y volvía a probar.
          </P>
          <P>
            Poco a poco empecé a entender que programar no era simplemente copiar código de un tutorial y hacer que funcionara. Había que entender cómo se conectaban las diferentes partes, por qué se elegía una tecnología sobre otra y, sobre todo, cómo pensar el proyecto antes de empezar a construirlo.
          </P>
          <P>
            Como tenía que trabajar y también ir a la universidad, aprender se volvía todavía más complicado. En promedio tenía unas dos horas disponibles al día, y trataba de aprovecharlas al máximo para seguir aprendiendo. Así fue como empecé mi cuarto proyecto, después de tres fracasos.
          </P>
          <P>
            Para ese momento ya habían pasado alrededor de seis meses desde que empecé a dedicarle tiempo a esto. Todavía no sabía demasiado, pero al menos ya entendía muchas cosas que antes ni siquiera sabía que existían. Además, como todavía no tenía que pagar ningún plan de inteligencia artificial ni gastar dinero en herramientas, podía experimentar sin preocuparme demasiado por los costos. Con lo que tenía en GitHub me bastaba para intentar construir algo sencillo y, sobre todo, funcional.
          </P>
          <P>Al principio estaba bastante motivado. Sentía que esta vez podía ser diferente.</P>
          <P>
            Pero conforme pasaron las semanas, empecé a sentir que el cuarto proyecto tampoco iba a funcionar. Cada vez que intentaba arreglar algo, otra cosa se rompía. Solucionaba un problema y aparecía otro. A veces hacía un cambio que parecía insignificante y terminaba dañando algo que llevaba días funcionando.
          </P>
          <P>
            Y eso era especialmente frustrante porque no tenía todo el día para dedicarle al proyecto. Algunos días podía pasar cuatro o cinco días intentando descubrir un problema que, una vez encontrado, resultaba ser una tontería. Podía estar horas pensando que había cometido un error enorme, cuando al final era algo pequeño que simplemente no sabía dónde buscar.
          </P>
          <P>Había momentos en los que sentía que estaba avanzando y, de repente, volvía dos pasos atrás.</P>
          <P>
            Y aunque cada uno de esos problemas me frustraba muchísimo, también me estaba enseñando algo que ningún tutorial podía enseñarme: cómo se siente realmente construir algo cuando no tenés a alguien diciéndote exactamente qué hacer. No tenía un camino claro. Tenía que descubrirlo mientras avanzaba.
          </P>
          <P>
            Pero llegó un punto en el que, por más que aprendía, no conseguía resultados y eso empezó a cansarme. En ese momento de mi vida, <Mark>dejé Recallyah de lado por un buen tiempo, aproximadamente 2 meses</Mark>. Estuve a punto de rendirme, no porque no me gustara la idea, sino porque sentía que estaba poniendo tiempo y esfuerzo en algo que simplemente no estaba funcionando.
          </P>
          <P>
            Además, tenía muchos proyectos de la universidad pendientes, el trabajo me estaba jodiendo la vida y mi vida social estaba cayendo en pedazos. Sentía que tenía demasiadas cosas encima y que Recallyah, en lugar de ser algo que estaba construyendo poco a poco, se había convertido en otra cosa más que no estaba pudiendo sacar adelante.
          </P>
          <P>Antes de seguir quisiera hacerte una pregunta.</P>
          {!open.q3 && <Question q={q.q3} onPick={pick} />}
            </div>
          )}
          {open.q3 && (
            <div className={fresh === 'q3' ? 'story-reveal' : undefined}>
          <Aside id="q3" value={answers.q3 || ''} />

          <P>
            Durante esos dos meses empecé a dedicarle más tiempo a mi vida. Pasaba más tiempo con mis amigos de la universidad, le dedicaba más tiempo a mi deporte favorito y, en ese proceso, hasta volví a enamorarme. No voy a hablar demasiado de ese tema aquí; talvez algún día le dedique un capítulo completo. La verdad, fue algo muy bonito y no me arrepiento de nada. Lo disfruté, la pasé bien y creo que también necesitaba vivir todas esas cosas.
          </P>
          <P>
            Pero, aunque estaba disfrutando más mi vida, seguía sintiendo un vacío. Había cosas que me hacían feliz, pero sentía que algo todavía no me estaba llenando completamente. Y fue justamente en esa etapa cuando conocí a una persona que terminaría siendo un amigo muy especial para mí. Él también llegó a mi vida en la universidad y, aunque en ese momento no sabía todo lo que iba a significar para mí, poco a poco empezó a formar parte de mi historia.
          </P>
          <P>
            Llegó como cualquier otro compañero de clase. Me contó un poco de su historia y me explicó que ya tenía experiencia en este tema, porque se había graduado de un técnico relacionado con esto. Nos empezamos a llevar bien y poco a poco comenzó a explicarme algunas cosas. Me enseñó un poco de todo y, además, me ponía a investigar temas que ya estaban relacionados con construir mi propia idea.
          </P>
          <P>
            Sin darme cuenta, empecé a volver a interesarme por todo aquello que había dejado de lado. Y así, una tarde, a mediados de 2025, decidí retomar el proyecto.
          </P>
          <Pull>
            Y así es como <Mark>Recallyah volvió a nacer</Mark>.
          </Pull>

          <P>
            Primero empecé a investigar qué tecnologías usar, qué stack, qué extensiones, qué librerías, tipos de letra, diseños, absolutamente todo. Esta vez quería tener una idea más clara de lo que iba a hacer, así que fui apuntando todo en un cuaderno. Después empecé con las ideas: qué tenía que tener Recallyah, qué no tenía que tener y, sobre todo, cuál iba a ser su diferenciador. Fui anotando todo hasta tener bastante claro qué quería construir.
          </P>
          <P>Ya teniendo ambas cosas claras, empecé con el código.</P>
          <P>
            Al principio Recallyah era simplemente un calendario con dos botones: uno para editar y otro para agregar eventos, además de un switch para cambiar de fecha dentro del calendario. No tenía backend ni base de datos.
          </P>
          <P>
            El backend, explicado de una manera sencilla, es la parte de una aplicación que no vemos. Es donde ocurre gran parte de la lógica que hace que una aplicación funcione. Si una aplicación fuera un restaurante, nosotros estaríamos en el comedor viendo el menú y haciendo nuestro pedido, mientras que el backend sería la cocina: el lugar donde se procesa lo que pedimos antes de devolvernos el resultado.
          </P>
          <P>
            Por otro lado, una base de datos es el lugar donde se guarda la información que una aplicación necesita recordar. Siguiendo con el ejemplo del restaurante, sería como tener registrado todo: los pedidos, los clientes, los productos y cualquier otra información importante. En una aplicación puede guardar usuarios, hábitos, notas, configuraciones y prácticamente cualquier dato que necesite conservarse.
          </P>
          <P>
            En ese momento Recallyah no tenía nada de eso. Era algo bastante simple y, si cerraba la aplicación o recargaba, podía perder todo lo que había hecho. Pero mientras iba avanzando, empecé a agregar más funciones y más secciones. También llevaba apuntado qué hacía cada archivo de código que creaba, para intentar no perderme entre tantas cosas.
          </P>
          <P>
            Y así fui dándole duro a Recallyah. Cada vez que tenía tiempo me sentaba frente a la computadora y empezaba a trabajar. Como en ese momento teníamos un restaurante, muchas veces entraba a cocinar y, cuando terminaba, salía y me ponía frente a la computadora a seguir trabajando. Y así fue durante muchos meses.
          </P>

          <P>
            Después de aproximadamente ocho meses, ya tenía algo medio funcional. Recallyah tenía un calendario, una sección de notas, un área de trabajo general, temas de colores, una página web, una sección de hábitos y una sección de rutinas.
          </P>
          <P>Ya no era aquel simple calendario con dos botones con el que había empezado.</P>
          <P>Aquí les muestro una foto de cómo se veía en ese momento.</P>
          <div className="story-gallery story-from-side">
            {SHOTS.map((src) => (
              <button key={src} type="button" onClick={() => setZoom(src)}>
                <img src={src} alt="Recallyah después de unos ocho meses" />
              </button>
            ))}
          </div>
          <P>
            Esas capturas que vieron eran una pequeña parte del trabajo que había construido durante los últimos ocho meses. Para ese momento ya le había agarrado muchísimo cariño a Recallyah. Había pasado incontables horas frente a la computadora, aprendiendo cosas que al principio ni siquiera entendía, solucionando problemas y agregando poco a poco cada una de esas funciones. Ya no sentía que simplemente estaba haciendo una aplicación; sentía que estaba construyendo algo que era mío.
          </P>
          <P>Pero hay algo que quiero que te preguntes antes de continuar:</P>
          {!open.q4 && <Question q={q.q4} onPick={pick} />}
            </div>
          )}
          {open.q4 && (
            <div className={fresh === 'q4' ? 'story-reveal' : undefined}>
          <Aside id="q4" value={answers.q4 || ''} />
          <P>
            Yo todavía no tenía una respuesta para esa pregunta. Lo único que sabía en ese momento era que le había dedicado ocho meses de mi vida a Recallyah y que ya le había agarrado demasiado cariño como para simplemente verlo como otro proyecto más.
          </P>

          <P>
            Y creo que esto también representa una parte de la vida que muchas veces no queremos aceptar: podés querer muchísimo algo y aun así estar haciéndolo mal. Podés dedicarle tiempo, esfuerzo, ilusión y hasta una parte de vos, pero eso no significa que necesariamente vaya a funcionar. A veces pensamos que mientras más queremos algo, más cerca estamos de conseguirlo, cuando en realidad también necesitamos detenernos, observar lo que estamos haciendo y preguntarnos si realmente está funcionando.
          </P>
          <P>Y esa misma confianza que le tenía a Recallyah <Mark>terminó llevándola otra vez a la ruina</Mark>.</P>
          <P>
            El proyecto no estaba muy bien montado. Detrás de él había una curva de aprendizaje muy grande y muchas cosas que yo todavía no entendía. Tal vez si Recallyah llegaba a cierta cantidad de usuarios, simplemente se caía. En ese momento tampoco había tomado en cuenta muchos factores que forman parte de crear un producto de verdad. Yo estaba tan concentrado en construir funciones que muchas veces olvidaba preguntarme si realmente eran necesarias o si las personas iban a entender cómo utilizarlas.
          </P>
          <P>
            Y si ven las capturas de cómo se veía en ese momento, probablemente puedan darse cuenta de otro de los problemas: todo era demasiado complejo de entender. Nada era realmente intuitivo. Tal vez yo podía entenderlo porque llevaba ocho meses construyéndolo y sabía exactamente dónde estaba cada cosa, pero una persona que llegara por primera vez probablemente no tendría ni idea de qué hacer.
          </P>
          <P>
            Era bonito, sí. Había muchas funciones y había conseguido construir algo que meses atrás ni siquiera sabía cómo hacer. Pero había una diferencia enorme entre que algo fuera bonito y que realmente funcionara bien.
          </P>
          <P><Mark>Recallyah podía verse bien, pero no era ni eficiente ni eficaz.</Mark></P>
          <P>
            Y ahí estaba otro de mis problemas: estaba tan orgulloso de lo que había construido que no me había detenido a preguntarme si realmente estaba construyendo algo que otras personas pudieran usar.
          </P>

          <P>
            Llegando a este punto, tuve la oportunidad de participar en mi primer hackathon. Fui con el amigo que había conocido en la universidad y con otro amigo más. La experiencia fue bastante interesante y aprendí muchísimo, aunque lastimosamente no pudimos ganar porque nos descalificaron al pensar que ya habíamos avanzado en el proyecto antes de que comenzara el hackathon.
          </P>
          <P>
            Aun así, para mí terminó siendo una experiencia mucho más importante de lo que esperaba. Aproveché para hablar con mi amigo, que tenía bastante más experiencia que yo, y le mostré cómo iba Recallyah. Él ya había visto parte del proyecto y sabía cuánto tiempo llevaba trabajando en él, pero esta vez pudo verlo desde otra perspectiva.
          </P>
          <P>
            Me dijo que la aplicación era bonita y que se notaba que había bastante trabajo detrás, pero que al entrar no sabía qué tenía que hacer.
          </P>
          <P>
            Y aunque esa era prácticamente la misma conclusión a la que yo ya había llegado, escucharlo de alguien que tenía más experiencia me hizo tomarlo todavía más en serio. Después de todo, yo podía pasar meses diciéndome a mí mismo que eventualmente iba a funcionar, pero si una persona entraba por primera vez y no entendía qué hacer, entonces había algo que tenía que cambiar.
          </P>
          <P>
            También aproveché para preguntarle algunas dudas que tenía y volvió a echarme una mano con varias cosas. Esa conversación terminó siendo uno de esos momentos que, aunque en ese instante parecen pequeños, después uno se da cuenta de que cambiaron bastante el rumbo de lo que estaba haciendo.
          </P>
          <P>Y así fue como decidí comenzar otra vez con Recallyah.</P>
          <P>Pero esta vez quería hacerlo diferente.</P>
          <P>
            Ya no quería simplemente agregar más funciones y hacer que la aplicación se viera mejor. Quería entender mucho más antes de volver a construirla. Empecé a investigar nuevamente, pero ahora con una idea mucho más clara de lo que estaba buscando.
          </P>
          <P>Ya había aprendido por las malas que <Mark>tener muchas funciones no significaba tener un buen producto</Mark>.</P>
          <P>
            Esta vez quería construir algo que tuviera sentido desde el momento en que alguien lo abriera por primera vez.
          </P>
          {!open.q5 && <Question q={q.q5} onPick={pick} />}
            </div>
          )}
          {open.q5 && (
            <div className={fresh === 'q5' ? 'story-reveal' : undefined}>
          <Aside id="q5" value={answers.q5 || ''} />
          <P>
            Así que, antes de volver a construir todo por sexta vez, decidí ponerme a analizar y pensar las cosas. Empecé a preguntarme: ¿cómo puedo ayudar a las personas con Recallyah?, ¿cómo puedo generar valor?, ¿cómo hago para que las personas usen la aplicación y quieran quedarse en ella? Y, sobre todo, ¿cómo podía diferenciarme del resto?
          </P>
          <P>
            Esta vez había reunido toda la experiencia que había conseguido durante los meses anteriores, incluyendo todos los errores que había cometido. Ya sabía que simplemente agregar funciones no era suficiente. Necesitaba que Recallyah tuviera una razón para existir y algo que hiciera que las personas pudieran recordarla.
          </P>

          <P>Así que empecé por la identidad.</P>
          <P>
            Quería algo que hiciera resaltar a Recallyah y que le diera una personalidad propia. Después de pensarlo bastante, opté por algo que terminaría convirtiéndose en una de las partes más importantes de la aplicación: una mascota.
          </P>
          <P>Y no quería cualquier mascota.</P>
          <Pull>
            <Mark>Elegí un gecko.</Mark>
          </Pull>
          <img className="story-peek" src="/historia/memo.png" alt="" />
          <P>
            Una de las cosas que más me gustaba de los geckos era la enorme variedad que existe entre ellos. Hay diferentes especies, colores, formas y características. No todos son iguales, y eso me parecía perfecto para representar algo que también pasa con nosotros: todos somos diferentes.
          </P>
          <P>
            Cada persona tiene una personalidad, gustos, metas y una forma distinta de vivir su día a día. Entonces pensé que los personajes de Recallyah también podían ser así. En lugar de tener una sola mascota que representara a todo el mundo, quería crear diferentes geckos, cada uno con su propia personalidad y apariencia.
          </P>
          <P>
            Uno podía ser más tranquilo, otro más aventurero, otro más elegante, otro más divertido. La idea era que cada persona pudiera encontrar un gecko con el que se sintiera identificada.
          </P>
          <P>
            Y poco a poco me fui dando cuenta de que los geckos no tenían que ser simplemente una decoración dentro de la aplicación. Podían convertirse en parte de la experiencia.
          </P>
          <P>
            Quería que cuando alguien abriera Recallyah no sintiera que estaba entrando a otra aplicación de hábitos llena de listas y números. Quería que sintiera que había algo diferente, algo con personalidad.
          </P>
          <P>Y ahí fue cuando Recallyah empezó a dejar de ser solamente una aplicación que yo estaba intentando construir.</P>
          <P>Estaba empezando a <Mark>convertirse en una marca</Mark>.</P>
          <P>
            Después de decidir que quería que los geckos fueran una parte importante de la identidad de Recallyah, decidí empezar a crear los personajes. Para esto trabajé con otro amigo que había conocido en la universidad. Estudiaba lo mismo que yo, pero tenía mucha experiencia en dibujo digital, así que hicimos un equipo bastante sencillo: yo pensaba las ideas y definía cómo quería que fuera cada personaje, mientras que él se encargaba de convertir esas ideas en los diseños finales.
          </P>
          <P>
            Yo le explicaba la personalidad que quería para cada uno, los colores, el estilo y lo que quería transmitir con el personaje. Después él se encargaba de darle vida a esas ideas.
          </P>
          <P>Así fue como terminamos creando cinco personajes.</P>
          <P>
            Y bro, si estás viendo esto, de verdad quiero agradecerte. Me ayudaste muchísimo durante esta etapa y una buena parte de la identidad que terminó teniendo Recallyah también existe gracias a vos.
          </P>

          <Character
            name="Memo"
            src="/historia/memo.png"
            paragraphs={[
              'El primero que creamos fue Memo.',
              'Memo es el personaje principal de Recallyah. Desde el principio quería que fuera alguien bastante abierto, alguien que pudiera acercarse fácilmente a otras personas y que tuviera esa personalidad de alguien que siempre está dispuesto a ayudar.',
              'También quería que tuviera ese lado de una persona que aprende y que después puede compartir lo que aprendió con los demás. No quería que fuera el típico personaje que parece tener todas las respuestas, sino alguien que simplemente sabe algunas cosas, sigue aprendiendo y puede ayudar a otros en el camino.',
              'En pocas palabras, quería que Memo se sintiera como alguien con quien fuera fácil conectar.',
              'Y este fue el resultado final:',
            ]}
          />
          <P>
            Memo fue el primero, pero después vinieron otros cuatro personajes, cada uno con una personalidad y un diseño completamente diferente.
          </P>
          <Character
            name="Miel"
            src="/historia/miel.png"
            paragraphs={[
              'El segundo personaje fue Miel.',
              'Miel tiene una personalidad bastante diferente a la de Memo. Desde el principio quería que fuera alguien más tranquilo e introvertido, de esos que antes de hacer algo prefieren pensarlo un poco. No es que no tenga cosas que decir o que no quiera participar, simplemente suele tomarse su tiempo antes de actuar.',
              'Por eso también decidí que fuera amarillo. Quería que tuviera una apariencia que se sintiera tranquila y amigable, pero que al mismo tiempo combinara con esa personalidad más reservada.',
              'Miel representa un poco esa parte de nosotros que necesita detenerse, pensar las cosas y no hacer todo de inmediato. A veces actuar rápido funciona, pero otras veces simplemente necesitamos sentarnos y pensar un poco antes de tomar una decisión.',
              'Y este fue el resultado final:',
            ]}
          />
          <Character
            name="Chispa"
            src="/historia/chispa.png"
            paragraphs={[
              'El tercero fue Chispa.',
              'Creo que el nombre le queda bastante bien. Chispa es un personaje con mucha más energía que los anteriores. Es de esos que siempre parecen tener ganas de hacer algo y que, cuando los demás están un poco desmotivados, intentan levantarles el ánimo.',
              'Quería que fuera alguien con una actitud bastante positiva, alguien que pudiera motivar a los demás incluso cuando las cosas no estuvieran saliendo del todo bien.',
              'Pero también quería que tuviera un pequeño defecto. Chispa puede ser impulsivo y muchas veces hace las cosas antes de pensarlas demasiado. Mientras Miel probablemente se quedaría pensando qué hacer, Chispa ya estaría haciéndolo.',
              'Y creo que eso también era importante para los personajes. No quería que todos fueran perfectos o que cada uno tuviera solamente características positivas. Cada uno tenía que tener su propia forma de ser, con sus cosas buenas y también con sus pequeños defectos.',
              'Chispa es básicamente esa persona que quizá no siempre piensa todo antes de actuar, pero que casi siempre intenta mantener una buena actitud y contagiarla a los demás.',
              'Y este fue el resultado final:',
            ]}
          />
          <Character
            name="Coral"
            src="/historia/coral.png"
            paragraphs={[
              'El cuarto personaje fue Coral.',
              'Coral es probablemente el que más representa la parte física de los personajes. Es fuerte, le gusta el deporte y no tiene ningún problema en mostrar sus músculos. Desde el principio quería que tuviera una apariencia que transmitiera energía y fuerza, por eso el rojo terminó siendo el color perfecto para él.',
              'Pero aunque físicamente es probablemente el más fuerte del grupo, también quería que fuera alguien bastante feliz y con una personalidad positiva. No quería que se sintiera como el típico personaje serio que solamente está ahí para demostrar que es fuerte. Coral disfruta lo que hace y se nota.',
              'Su pequeño defecto es que muchas veces siente que tiene que poder con todo por sí mismo. Puede ser muy bueno aguantando y esforzándose, pero a veces le cuesta reconocer que también necesita descansar o aceptar ayuda de los demás.',
              'Y creo que eso también forma parte de su personalidad: ser fuerte no significa que tengas que poder con todo siempre.',
              'Y este fue el resultado final:',
            ]}
          />
          <Character
            name="Roxi"
            src="/historia/roxi.png"
            paragraphs={[
              'El quinto personaje fue Roxi.',
              'Con Roxi quería hacer algo un poco diferente. Desde el diseño decidí ponerle los ojos en forma de llama, porque quería que tuviera una apariencia que llamara la atención y que transmitiera cierta intensidad. Su color es morado y quería que su personalidad tuviera algo que la diferenciara bastante de los demás.',
              'Roxi es una chica muy cuidadora. Es de esas personas que están pendientes de los demás, que se preocupan por cómo están las personas que quiere y que muchas veces piensan en cosas que los demás ni siquiera han notado.',
              'A diferencia de Miel, que es más tranquilo y reflexivo, Roxi está mucho más enfocada en proteger y anticiparse a lo que pueda pasar. No solamente piensa antes de actuar, sino que intenta imaginar qué podría suceder después y cómo podría evitar que algo salga mal.',
              'Mientras Miel podría preguntarse “¿qué debería hacer ahora?”, Roxi probablemente estaría pensando “¿qué podría pasar después y cómo puedo evitar que alguien salga lastimado?”.',
              'También quería que tuviera una visión más hacia el futuro. Me gustaba la idea de que representara esa parte de nosotros que siempre está pendiente de lo que viene y que intenta prepararse para los problemas antes de que aparezcan.',
              'Y aunque es una persona muy cuidadora, eso también puede convertirse en una debilidad. A veces puede preocuparse demasiado por los demás y olvidarse un poco de sí misma. Puede querer proteger tanto a las personas que termina cargando con problemas que ni siquiera le corresponden.',
              'Pero creo que precisamente eso hace que Roxi se sienta más real. No quería crear personajes perfectos. Quería que cada uno tuviera cosas buenas, pero también características que pudieran llegar a jugarles en contra.',
              'Y este fue el resultado final:',
            ]}
          />
          <P>
            Con Roxi ya estaban completos los cinco personajes que habíamos creado. Cada uno tenía una personalidad diferente y una forma distinta de enfrentar las cosas.
          </P>
          <P>
            Memo era más abierto y dispuesto a ayudar. Miel era tranquilo y reflexivo. Chispa tenía mucha energía y siempre intentaba mantener una buena actitud. Coral representaba la fuerza, el deporte y el esfuerzo. Y Roxi era la cuidadora del grupo, siempre pendiente de los demás y de lo que podía venir.
          </P>
          <P>Cinco personajes diferentes, cada uno con sus propias virtudes y defectos.</P>
          <P>
            Y finalmente, los geckos empezaban a convertirse en algo más que una mascota para Recallyah. Empezaban a representar diferentes formas de ser y diferentes maneras de enfrentar la vida.
          </P>
          {!isAnswered(answers.q6) && <Question q={q.q6} onPick={pick} />}
          {isAnswered(answers.q6) && <Aside id="q6" value={answers.q6 || ''} />}
            </div>
          )}
        </section>
      </main>
      {zoom && (
        <button type="button" className="story-lightbox" onClick={() => setZoom(null)} aria-label="Cerrar imagen">
          <img src={zoom} alt="" />
        </button>
      )}
    </div>
  );
}

function Character({
  name,
  src,
  paragraphs,
}: {
  name: string;
  src: string;
  paragraphs: string[];
}) {
  return (
    <section>
      {paragraphs.map((text) => (
        <P key={text}>{text}</P>
      ))}
      <figure className="story-figure">
        <img src={src} alt={name} />
        <figcaption>{name}</figcaption>
      </figure>
    </section>
  );
}
