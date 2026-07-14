import Modal from '@/shared/ui/Modal';
import { Check, Sparkles } from '@/shared/ui/icons';
import { FREE_LIMITS, PRO_AI_DAILY } from '@/shared/pro';
import { MAX_TAGS_PRO } from '@/data/tagStore';

// Modal de mejora a Pro (estilo apps de suscripción): compara el plan actual
// (Gratis, con sus límites concretos) contra Pro (ilimitado + extras), resalta
// Pro y lanza el checkout desde su CTA. Relativo y responsive: las dos tarjetas
// se apilan en pantallas angostas.
// Las dos listas dicen lo MISMO en el mismo orden, con el número de cada plan:
// así el beneficio se lee de un vistazo (15 → sin tope · 5 → 12 · 3 → 100).
const FREE_FEATURES = [
  `${FREE_LIMITS.events} eventos activos (entre rutinas y hábitos)`,
  `${FREE_LIMITS.tags} etiquetas (#tags) con color`,
  `${FREE_LIMITS.aiPerDay} pedidos a la IA por día`,
  `Dictado de hasta ${FREE_LIMITS.aiWords} palabras por pedido`,
  'Recordatorios, calendario y notas',
];

// NADA de "skins exclusivos" ni "gecko a tope": el gecko, las rachas y los skins
// se ganan con HÁBITOS, no se compran. Pro solo levanta topes de uso.
// Y las etiquetas NO son ilimitadas ni pagando: el color es único por tag
// (@@unique([userId, color]) en la DB), así que el techo es la paleta.
const PRO_FEATURES = [
  'Eventos activos ilimitados (rutinas + hábitos)',
  `${MAX_TAGS_PRO} etiquetas (#tags): todos los colores`,
  `${PRO_AI_DAILY} pedidos a la IA por día`,
  'Dictado sin límite de palabras',
  'Recordatorios, calendario y notas',
];

// La activación self-serve se fue de acá y del backend (`POST /auth/pro` quedó
// apagado con ALLOW_SELF_SERVE_PRO): activaba Pro GRATIS con un click, así que
// mantenerla mientras se cobra en el móvil sería regalar el producto. En la web, hasta
// que exista checkout, este modal SOLO informa qué incluye Pro.
export default function ProModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Mejorá tu plan" onClose={onClose}>
      <div className="pro-modal">
        <div className="pro-plans">
          <div className="pro-plan">
            <div className="pro-plan__name">Gratis</div>
            <div className="pro-plan__price">
              $0<span>/mes</span>
            </div>
            <div className="pro-plan__tag">Tu plan actual</div>
            <ul className="pro-feats">
              {FREE_FEATURES.map((f) => (
                <li key={f}>
                  <Check size={16} /> {f}
                </li>
              ))}
            </ul>
          </div>

          <div className="pro-plan pro-plan--pro">
            <div className="pro-plan__badge">
              <Sparkles size={14} /> Pro
            </div>
            <div className="pro-plan__name">Recallyah Pro</div>
            {/* SIN precio. Mostrar "$3.99/mes" cuando no hay checkout es prometer un
                cobro que no existe — y el botón, además, activaba Pro GRATIS. El
                precio real lo pone la tienda (móvil); en la web, hasta que haya
                checkout, esto es un anuncio, no una venta. */}
            <div className="pro-plan__tag">Todo lo de Gratis, sin límites</div>
            <ul className="pro-feats">
              {PRO_FEATURES.map((f) => (
                <li key={f}>
                  <Check size={16} /> {f}
                </li>
              ))}
            </ul>
            <button className="cfg-pro-btn" disabled>
              Próximamente
            </button>
          </div>
        </div>

        <button className="pro-modal__later" onClick={onClose}>
          Quizás después
        </button>
      </div>
    </Modal>
  );
}
