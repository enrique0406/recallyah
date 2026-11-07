import { useNavigate } from 'react-router-dom';
import { Back, BarChartBig } from '@/shared/ui/icons';

export default function ComparativasPage() {
  const navigate = useNavigate();

  return (
    <div className="screen">
      <div className="nrme-bar">
        <button className="nrme-iconbtn" onClick={() => navigate('/')} aria-label="Volver al inicio">
          <Back />
        </button>
      </div>
      <header className="screen-header" style={{ paddingTop: 0 }}>
        <div className="screen-title">
          <BarChartBig size={20} style={{ verticalAlign: '-3px', marginRight: 8 }} />
          Recallyah frente a otras apps de hábitos
        </div>
      </header>

      <div className="legal">
        <p className="legal-meta">Comparativa actualizada: 7 de noviembre de 2026</p>

        <p>
          <strong>Habitica</strong>, <strong>Streaks</strong> y <strong>Loop Habit Tracker</strong> son
          referentes conocidos para llevar hábitos. Esta comparativa explica en qué se parecen a{' '}
          <strong>Recallyah</strong> y en qué se diferencia, para que elijas con información real antes
          de instalar otra app más.
        </p>

        <h3>Recallyah vs. Habitica</h3>
        <p>
          Habitica convierte tus hábitos en un juego RPG: subís de nivel, perdés vida si fallás, hay
          gremios y misiones. Es motivador si te gusta la mecánica de videojuego, pero el sistema puede
          sentirse pesado cuando solo querés anotar una rutina y seguir con tu día.
        </p>
        <p>
          Recallyah no es un juego: es un sistema de <strong>rutinas, hábitos y notas</strong> en un
          mismo lugar, con una mascota (tu gecko de racha) que evoluciona con tu constancia sin menús de
          inventario ni combate. Además, podés crear hábitos y rutinas hablando, algo que Habitica no
          ofrece.
        </p>

        <h3>Recallyah vs. Streaks</h3>
        <p>
          Streaks es minimalista y rápido, pensado solo para marcar hábitos diarios en iOS. No tiene
          notas, no tiene calendario de rutinas y no sincroniza con Android.
        </p>
        <p>
          Recallyah suma lo que Streaks no tiene: notas rápidas, calendario de rutinas y cuenta en la
          nube que funciona igual en celular y computadora, en vez de quedar atada a un solo dispositivo.
        </p>

        <h3>Recallyah vs. Loop Habit Tracker</h3>
        <p>
          Loop es gratuito, de código abierto y muy enfocado en estadísticas de hábitos (gráficos,
          puntuación, repeticiones). Es sólido para medir, pero se queda corto si también querés planear
          rutinas o anotar ideas sueltas del día.
        </p>
        <p>
          Recallyah combina esa medición de constancia con rutinas organizadas por calendario y notas,
          todo sincronizado en tu cuenta, para no andar saltando entre tres apps distintas.
        </p>

        <h3>¿Cuándo conviene cada una?</h3>
        <ul>
          <li>Si querés gamificación tipo RPG y no te molesta la curva de aprendizaje: Habitica.</li>
          <li>Si solo usás iPhone y querés lo más simple posible: Streaks.</li>
          <li>Si lo que más te importa son las estadísticas y el código abierto: Loop Habit Tracker.</li>
          <li>
            Si querés rutinas, hábitos y notas en un solo sistema, creado también por voz y sincronizado
            entre dispositivos: Recallyah.
          </li>
        </ul>

        <p>
          Recallyah está en beta privada. Si querés probarlo, podés sumarte a la whitelist desde el{' '}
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
