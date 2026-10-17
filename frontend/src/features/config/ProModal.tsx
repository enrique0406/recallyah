import { useTranslation } from 'react-i18next';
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
// [clave de traducción, valores]
const FREE_FEATURES: [string, Record<string, number>?][] = [
  ['general.tienda.pro.freeTipos', { routines: FREE_LIMITS.routines, habits: FREE_LIMITS.habits, events: FREE_LIMITS.events }],
  ['general.tienda.pro.freeMini', { count: FREE_LIMITS.stepsPerRoutine }],
  ['pro.free.etiquetas', { tags: FREE_LIMITS.tags }],
  ['pro.free.iaPorDia', { aiPerMonth: FREE_LIMITS.aiPerMonth }],
  ['pro.free.dictado', { aiWords: FREE_LIMITS.aiWords }],
  ['pro.compartidoLista'],
];

// NADA de "skins exclusivos" ni "gecko a tope": el gecko, las rachas y los skins
// se ganan con HÁBITOS, no se compran. Pro solo levanta topes de uso.
// Y las etiquetas NO son ilimitadas ni pagando: el color es único por tag
// (@@unique([userId, color]) en la DB), así que el techo es la paleta.
const PRO_FEATURES: [string, Record<string, number>?][] = [
  ['general.tienda.pro.proTipos'],
  ['pro.pro.etiquetas', { maxTagsPro: MAX_TAGS_PRO }],
  ['pro.pro.iaPorDia', { proAiDaily: PRO_AI_DAILY }],
  ['pro.pro.dictado'],
  ['pro.compartidoLista'],
];

// La activación self-serve se fue de acá y del backend (`POST /auth/pro` quedó
// apagado con ALLOW_SELF_SERVE_PRO): activaba Pro GRATIS con un click, así que
// mantenerla mientras se cobra en el móvil sería regalar el producto. En la web, hasta
// que exista checkout, este modal SOLO informa qué incluye Pro.
export default function ProModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal title={t('general.tienda.pro.titulo')} onClose={onClose}>
      <div className="pro-modal">
        <div className="pro-plans">
          <div className="pro-plan">
            <div className="pro-plan__name">{t('general.tienda.pro.gratis')}</div>
            <div className="pro-plan__price">
              $0<span>{t('pro.porMes')}</span>
            </div>
            <div className="pro-plan__tag">{t('general.tienda.pro.planActual')}</div>
            <ul className="pro-feats">
              {FREE_FEATURES.map(([key, vars]) => (
                <li key={key}>
                  <Check size={16} /> {t(key, vars)}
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
            <div className="pro-plan__tag">{t('general.tienda.pro.todoSinLimites')}</div>
            <ul className="pro-feats">
              {PRO_FEATURES.map(([key, vars]) => (
                <li key={key}>
                  <Check size={16} /> {t(key, vars)}
                </li>
              ))}
            </ul>
            <button className="cfg-pro-btn" disabled>
              {t('store.proximamenteTitulo')}
            </button>
          </div>
        </div>

        <button className="pro-modal__later" onClick={onClose}>
          {t('pro.quizasDespues')}
        </button>
      </div>
    </Modal>
  );
}
