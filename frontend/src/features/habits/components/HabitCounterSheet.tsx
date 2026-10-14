import { useEffect, useLayoutEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '@/data/store';
import { useCounterSheet } from '@/data/counterSheet';
import { completionCountOf } from '@/domain/metrics';
import { timesPerDayOf } from '@/domain/lens';
import { stripTags } from '@/domain/tags';
import { playToggle, playRemove } from '@/data/sound';
import { tapHaptic } from '@/data/haptics';
import ProgressRing from '@/shared/ui/ProgressRing';
import { Minus, Plus, X } from '@/shared/ui/icons';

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
              <button className="sheet-x" onClick={onClose} aria-label="Cerrar">
                <X size={18} />
              </button>
            </div>

            <div className="counter-body">
              <div className={`counter-ring ${count >= target ? 'is-done' : ''}`}>
                <ProgressRing
                  ratio={shownRatio}
                  size={168}
                  stroke={15}
                  label={`${count}/${target}`}
                />
              </div>

              <div className="counter-controls">
                <button
                  className="counter-btn"
                  onClick={() => {
                    setCount(item.id, count - 1, day);
                    tapHaptic();
                    playRemove(); // sonido de quitar
                  }}
                  disabled={count <= 0}
                  aria-label="Quitar una vez"
                >
                  <Minus size={22} />
                </button>
                <button
                  className="counter-btn counter-btn--add"
                  onClick={() => {
                    setCount(item.id, count + 1, day);
                    tapHaptic();
                    playToggle(true); // el sonido del check que da dopamina
                  }}
                  disabled={count >= target}
                  aria-label="Sumar una vez"
                >
                  <Plus size={22} />
                </button>
              </div>

              <div className="counter-hint">
                {count >= target
                  ? '¡Completo! 🎉'
                  : `Te ${left === 1 ? 'falta' : 'faltan'} ${left} ${left === 1 ? 'vez' : 'veces'}`}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
