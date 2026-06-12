import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '@/data/store';
import { useHabitDrawer } from '@/data/habitDrawer';
import { X } from '@/shared/ui/icons';
import HabitDetailContent from './HabitDetailContent';

// Panel lateral (drawer) con el detalle de un hábito, en una columna. Entra
// desde la derecha; cierra con la X, click afuera o Esc. Se monta una vez (App).
export default function HabitDrawer() {
  const id = useHabitDrawer((s) => s.id);
  const close = useHabitDrawer((s) => s.close);
  const item = useStore((s) => s.items.find((it) => it.id === id));

  useEffect(() => {
    if (!id) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id, close]);

  return (
    <AnimatePresence>
      {id && item && (
        <motion.div
          className="drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={close}
        >
          <motion.aside
            className="drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 34, stiffness: 340 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Detalle del hábito"
          >
            <div className="drawer-head">
              <button className="drawer-close" onClick={close} aria-label="Cerrar">
                <X size={18} />
              </button>
            </div>
            <div className="drawer-body">
              <HabitDetailContent item={item} onClose={close} />
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
