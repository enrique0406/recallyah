import { useNavigate } from 'react-router-dom';
import { Back, FileText } from '@/shared/ui/icons';

export default function HabitoQueDuraPost() {
  const navigate = useNavigate();

  return (
    <div className="screen">
      <div className="nrme-bar">
        <button className="nrme-iconbtn" onClick={() => navigate('/blog')} aria-label="Volver al blog">
          <Back />
        </button>
      </div>
      <header className="screen-header" style={{ paddingTop: 0 }}>
        <div className="screen-title">
          <FileText size={20} style={{ verticalAlign: '-3px', marginRight: 8 }} />
          Cómo crear un hábito que realmente dure
        </div>
      </header>

      <div className="legal">
        <p className="legal-meta">7 de noviembre de 2026</p>

        <p>
          La mayoría de los hábitos nuevos no fallan por falta de motivación el primer día — fallan
          porque nadie planeó qué pasa el día en que no hay ganas. Si tu plan depende de sentirte
          inspirado, dura poco.
        </p>

        <h3>1. Empezá más pequeño de lo que te parece razonable</h3>
        <p>
          "Meditar 10 minutos" suena bien hasta que tenés un día horrible. "Meditar 1 minuto" es tan
          fácil de cumplir que no hay excusa, y repetirlo todos los días importa más que la duración.
          Una vez que el hábito está instalado, crece solo.
        </p>

        <h3>2. Atalo a algo que ya hacés</h3>
        <p>
          Un hábito nuevo necesita un disparador. "Después de cepillarme los dientes, anoto una cosa
          por la que estoy agradecido" funciona mejor que "voy a escribir gratitud en algún momento del
          día". El disparador quita la decisión de cuándo hacerlo.
        </p>

        <h3>3. Hacé visible tu constancia, no solo tu intención</h3>
        <p>
          Anotar la intención ("quiero hacer ejercicio") no cambia nada por sí sola. Lo que sostiene un
          hábito es ver la racha acumulada — cada día que no la rompés pesa más que el día anterior. Por
          eso en Recallyah tu constancia tiene forma: un gecko que crece contigo cada racha que mantenés
          viva, en vez de solo un número en una lista.
        </p>

        <h3>4. Decidí antes qué pasa cuando falles un día</h3>
        <p>
          Vas a fallar un día, eso no es el problema. El problema es no tener decidido de antemano que
          al día siguiente seguís igual. "Nunca fallar dos días seguidos" es una regla más realista que
          "nunca fallar".
        </p>

        <h3>5. Bajá la fricción de registrarlo</h3>
        <p>
          Si anotar el hábito toma más esfuerzo que hacerlo, vas a dejar de anotarlo primero y de
          hacerlo después. Por eso en Recallyah podés crear y marcar hábitos hablando — decís qué
          hiciste y la IA lo registra, sin abrir formularios.
        </p>

        <p>
          Si querés aplicar esto con rutinas, hábitos y notas en un solo lugar, podés sumarte a la
          whitelist de Recallyah desde el{' '}
          <button
            onClick={() => navigate('/')}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'var(--accent, #5b5bd6)',
              textDecoration: 'underline',
              cursor: 'pointer',
              font: 'inherit',
            }}
          >
            inicio
          </button>
          .
        </p>
      </div>
    </div>
  );
}
