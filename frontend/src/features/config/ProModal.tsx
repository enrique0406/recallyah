import Modal from '@/shared/ui/Modal';
import { Check, Sparkles } from '@/shared/ui/icons';
import { openProCheckout, FREE_LIMITS } from '@/shared/pro';

// Modal de mejora a Pro (estilo apps de suscripción): compara el plan actual
// (Gratis, con sus límites concretos) contra Pro (ilimitado + extras), resalta
// Pro y lanza el checkout desde su CTA. Relativo y responsive: las dos tarjetas
// se apilan en pantallas angostas.
const FREE_FEATURES = [
  `${FREE_LIMITS.events} eventos (entre rutinas y hábitos)`,
  `${FREE_LIMITS.tags} etiquetas (#tags) con color`,
  `IA por voz: hasta ${FREE_LIMITS.aiWords} palabras por pedido`,
  'Recordatorios y calendario',
  'Tu gecko, rachas y medallas',
];

const PRO_FEATURES = [
  'Eventos ilimitados (rutinas + hábitos)',
  'Etiquetas y colores ilimitados',
  'IA por voz sin límite de palabras',
  'Tu gecko a tope + skins exclusivos',
  'Acceso anticipado a lo nuevo',
];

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
            <div className="pro-plan__price">
              $3.99<span>/mes</span>
            </div>
            <div className="pro-plan__tag">Todo lo de Gratis, sin límites</div>
            <ul className="pro-feats">
              {PRO_FEATURES.map((f) => (
                <li key={f}>
                  <Check size={16} /> {f}
                </li>
              ))}
            </ul>
            <button className="cfg-pro-btn" onClick={openProCheckout}>
              Mejorar a Pro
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
