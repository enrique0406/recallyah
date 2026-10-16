import { useEffect, useLayoutEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '@/data/store';
import { useCounterSheet } from '@/data/counterSheet';
import { completionCountOf } from '@/domain/metrics';
import { repDurationMinOf, timesPerDayOf } from '@/domain/lens';
import { useTranslation } from 'react-i18next';
import { stripTags } from '@/domain/tags';
import { playToggle, playRemove } from '@/data/sound';
import { tapHaptic } from '@/data/haptics';
import ProgressRing from '@/shared/ui/ProgressRing';
import { Minus, Plus, X } from '@/shared/ui/icons';
import { celebrate } from '@/features/celebration/confetti';

// Medio-modal (sheet desde abajo, como el de IA) para hábitos con VARIAS veces
// al día: anillo con las veces hechas (X/N) y botones + / − para registrar cada
// vez. Se monta UNA vez (en App) y lo abre el store useCounterSheet desde
// Hábitos o Rutinas.
export default function HabitCounterSheet() {
  const item = useCounterSheet((s) => s.item);
  const day = useCounterSheet((s) => s.day);
  const onClose = useCounterSheet((s) => s.close);
  const completions = useStore((s) => s.completions);
  const setCount = useStore((s) => s.setCompletionCount);
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  const target = item ? timesPerDayOf(item) : 1;
  const count = item ? completionCountOf(item.id, day, completions) : 0;
  const ratio = target > 0 ? Math.min(count, target) / target : 0;
  const left = Math.max(0, target - count);
  // Cronómetro por repetición (igual que la app): "Iniciar" fija timerEndsAt; al
  // vencer suma una vez y lo limpia.
  const durationMin = item ? repDurationMinOf(item) : undefined;
  const timerEndsAt = item ? completions.find((c) => c.itemId === item.id && c.day === day)?.timerEndsAt : undefined;
  const endsMs = timerEndsAt ? Date.parse(timerEndsAt) : 0;
  const running = !!endsMs && endsMs > now;
  const remain = running ? endsMs - now : 0;
  const nextRep = Math.min(count + 1, target);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [running, timerEndsAt]);
  useEffect(() => {
    if (!item || !timerEndsAt || Date.parse(timerEndsAt) > Date.now()) return;
    const next = Math.min(count + 1, target);
    setCount(item.id, next, day, null);
    if (next > count && next >= target) celebrate();
  }, [item, timerEndsAt, count, day, setCount, target]);
  const fmtRemain = (ms: number) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  // El anillo ANIMA al abrir: arranca en 0 (sync, antes de pintar) y sube hasta
  // el valor real en el siguiente frame (la transición CSS del ring lo anima).
  // También anima los cambios por + / − mientras está abierto.
  const [shownRatio, setShownRatio] = useState(0);
  const itemId = item?.id ?? null;
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- debe reiniciarse antes de pintar un hábito distinto
    setShownRatio(0);
  }, [itemId]);
  useEffect(() => {
    if (!item) return;
    const raf = requestAnimationFrame(() => setShownRatio(ratio));
    return () => cancelAnimationFrame(raf);
  }, [item, ratio]);

  return (
    <AnimatePresence>
      {item && (
        <motion.div
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="sheet sheet--counter"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grip" />

            <div className="sheet-head">
              <span className="sheet-title">{stripTags(item.text) || item.text}</span>
              <button className="sheet-x" onClick={onClose} aria-label={t('common.cerrar')}>
                <X size={18} />
              </button>
            </div>

            <div className="counter-body">
              <div className={`counter-ring ${count >= target ? 'is-done' : ''}`}>
                <ProgressRing
                  ratio={durationMin && running ? 1 - remain / (durationMin * 60_000) : shownRatio}
                  size={168}
                  stroke={15}
                  label={
                    running
                      ? fmtRemain(remain)
                      : durationMin && count < target
                        ? t('habits.contador.de', { current: nextRep, target })
                        : `${count}/${target}`
                  }
                />
              </div>

              {durationMin ? (
                <div className="counter-controls">
                  {running ? (
                    <button className="counter-btn counter-btn--wide" onClick={() => { tapHaptic(); playRemove(); setCount(item.id, count, day, null); }}>
                      {t('habits.contador.cancelar')}
                    </button>
                  ) : count >= target ? (
                    <button className="counter-btn" onClick={() => { tapHaptic(); playRemove(); setCount(item.id, count - 1, day); }} disabled={count <= 0} aria-label={t('habits.contador.quitar')}>
                      <Minus size={22} />
                    </button>
                  ) : (
                    <button
                      className="counter-btn counter-btn--add counter-btn--wide"
                      onClick={() => { tapHaptic(); setCount(item.id, count, day, new Date(Date.now() + durationMin * 60_000).toISOString()); }}
                    >
                      {t('habits.contador.iniciar')}
                    </button>
                  )}
                </div>
              ) : (
              <div className="counter-controls">
                <button
                  className="counter-btn"
                  onClick={() => {
                    setCount(item.id, count - 1, day);
                    tapHaptic();
                    playRemove(); // sonido de quitar
                  }}
                  disabled={count <= 0}
                  aria-label={t('habits.contador.quitar')}
                >
                  <Minus size={22} />
                </button>
                <button
                  className="counter-btn counter-btn--add"
                  onClick={() => {
                    setCount(item.id, count + 1, day);
                    if (count + 1 === target) celebrate();
                    tapHaptic();
                    playToggle(true); // el sonido del check que da dopamina
                  }}
                  disabled={count >= target}
                  aria-label={t('habits.contador.sumar')}
                >
                  <Plus size={22} />
                </button>
              </div>
              )}

              <div className="counter-hint">
                {count >= target
                  ? t('habits.contador.completo')
                  : durationMin
                    ? running
                      ? t('habits.contador.enCurso')
                      : t('habits.contador.de', { current: nextRep, target })
                    : t('habits.contador.faltan', { count: left })}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
