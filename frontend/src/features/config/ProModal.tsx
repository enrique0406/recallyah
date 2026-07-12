import { useState } from 'react';
import Modal from '@/shared/ui/Modal';
import { Check, Sparkles } from '@/shared/ui/icons';
import { FREE_LIMITS, PRO_AI_DAILY } from '@/shared/pro';
import { MAX_TAGS_PRO } from '@/data/tagStore';
import { activatePro } from '@/data/auth';
import { notifyError } from '@/shared/ui/toast';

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

export default function ProModal({ onClose }: { onClose: () => void }) {
  const [activating, setActivating] = useState(false);
  const [done, setDone] = useState(false);

  async function upgrade() {
    if (activating) return;
    setActivating(true);
    try {
      await activatePro();
      setDone(true);
    } catch {
      notifyError('No se pudo activar el plan. Probá de nuevo.');
      setActivating(false);
    }
  }

  // Recargar tras activar refleja Pro en toda la app (badge, límites) de una,
  // sin cablear reactividad al usuario cacheado en cada pantalla.
  const finish = () => window.location.reload();

  if (done) {
    return (
      <Modal title="¡Ya sos Pro! ✨" onClose={finish}>
        <div className="pro-modal pro-modal--done">
          <p className="pro-modal__doneText">
            Se levantaron los topes: eventos sin límite, {MAX_TAGS_PRO} etiquetas y{' '}
            {PRO_AI_DAILY} pedidos a la IA por día. ¡A disfrutarlo!
          </p>
          <button className="cfg-pro-btn" onClick={finish}>
            Empezar
          </button>
        </div>
      </Modal>
    );
  }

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
            <button className="cfg-pro-btn" onClick={upgrade} disabled={activating}>
              {activating ? 'Activando…' : 'Mejorar a Pro'}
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
