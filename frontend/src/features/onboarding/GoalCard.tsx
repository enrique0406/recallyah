import { useEffect } from 'react';
import { motion, useReducedMotion, type PanInfo } from 'framer-motion';
import { Flag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { playCheck } from '@/data/sound';
import { CICLO_DIAS, type CicloDias, type GoalProgress } from './progress';
import { GOAL_CARD_EXIT_MS } from './useOnboardingGoalCard';

const SWIPE_DISTANCE = 90;
const SWIPE_VELOCITY = 700;

// Barra de días hacia la meta con la bandera roja al final (rellena al llegar).
// Igual que GoalProgressBar de la app: se llena al aparecer.
function GoalBar({ ratio, arrived }: { ratio: number; arrived: boolean }) {
  const target = Math.max(0, Math.min(1, ratio));
  const reduce = useReducedMotion();
  return (
    <div className="goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(target * 100)}>
      <div className="goal-bar__track">
        <motion.span
          initial={{ width: reduce ? `${target * 100}%` : 0 }}
          animate={{ width: `${target * 100}%` }}
          transition={{ duration: reduce ? 0 : 0.9, ease: [0.33, 1, 0.68, 1] }}
        />
      </div>
      <Flag size={18} className="goal-bar__flag" fill={arrived ? 'currentColor' : 'none'} strokeWidth={2.2} />
    </div>
  );
}

// Tarjeta semanal de la meta (OnboardingGoalToast de la app): tocarla o
// deslizarla a un lado la descarta hasta la semana siguiente.
export function GoalToast({
  progress,
  line,
  leaving,
  onDismiss,
}: {
  progress: GoalProgress;
  line: string;
  leaving: boolean;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const reduce = useReducedMotion();

  useEffect(() => {
    playCheck();
  }, []);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) > SWIPE_DISTANCE || Math.abs(info.velocity.x) > SWIPE_VELOCITY) onDismiss();
  };

  return (
    <motion.button
      type="button"
      className="goal-card"
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
      animate={leaving ? { opacity: 0, y: reduce ? 0 : -10 } : { opacity: 1, y: 0 }}
      transition={{ duration: (leaving ? GOAL_CARD_EXIT_MS : 520) / 1000, ease: leaving ? [0.5, -0.3, 0.7, 0.3] : [0.18, 1.5, 0.4, 1] }}
      drag={leaving ? false : 'x'}
      dragSnapToOrigin
      dragElastic={0.6}
      onDragEnd={onDragEnd}
      onClick={onDismiss}
      disabled={leaving}
      title={t('assistant.notificaciones.hintAbrirDescartar')}
      aria-label={`${line}. ${progress.daysDone} / ${progress.daysTotal}`}
    >
      <span className="goal-card__line">{line}</span>
      <GoalBar ratio={progress.ratio} arrived={progress.arrived} />
      <span className="goal-card__days">
        {t('onboarding.progresoMeta.dias', { days: progress.daysDone, total: progress.daysTotal })}
      </span>
    </motion.button>
  );
}

// Al llegar a la meta: elegir la próxima fecha (NextHorizonCard de la app).
export function NextHorizonCard({ onPick, picking }: { onPick: (days: CicloDias) => void; picking: boolean }) {
  const { t } = useTranslation();
  return (
    <section className="goal-card goal-card--next" aria-label={t('onboarding.progresoMeta.proxima.titulo')}>
      <span className="goal-card__line">{t('onboarding.progresoMeta.proxima.titulo')}</span>
      <div className="goal-next">
        {CICLO_DIAS.map((days) => (
          <button key={days} type="button" className="goal-next__opt" disabled={picking} onClick={() => onPick(days)}>
            {t(`onboarding.progresoMeta.proxima.opciones.${days}`)}
          </button>
        ))}
      </div>
    </section>
  );
}
