import { useState } from 'react';
import { motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { Check, Trash } from '@/shared/ui/icons';

interface Props {
  children: React.ReactNode;
  onSwipeRight: () => void; // palomear
  onSwipeLeft: () => void; // archivar
  disabled?: boolean; // se apaga mientras se reordena (long-press)
}

function haptic() {
  if ('vibrate' in navigator) navigator.vibrate(12);
}

const THRESHOLD = 96;

// Fila deslizable. Derecha = palomear (verde), izquierda = borrar (rojo).
export default function SwipeRow({ children, onSwipeRight, onSwipeLeft, disabled }: Props) {
  const x = useMotionValue(0);
  const [bg, setBg] = useState<'done' | 'del' | null>(null);

  // Pista de fondo según dirección del arrastre.
  const leftOpacity = useTransform(x, [0, 60], [0, 1]);
  const rightOpacity = useTransform(x, [-60, 0], [1, 0]);

  const handleDrag = (_: unknown, info: PanInfo) => {
    setBg(info.offset.x > 8 ? 'done' : info.offset.x < -8 ? 'del' : null);
  };

  const handleEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > THRESHOLD) {
      haptic();
      onSwipeRight();
    } else if (info.offset.x < -THRESHOLD) {
      haptic();
      onSwipeLeft();
    }
    setBg(null);
  };

  return (
    <div className="swipe-wrap">
      <motion.div className="swipe-bg done-bg" style={{ opacity: leftOpacity }}>
        <span className="left-ico">
          <Check style={{ width: 22, height: 22 }} /> Listo
        </span>
      </motion.div>
      <motion.div className="swipe-bg del-bg" style={{ opacity: rightOpacity }}>
        <span className="right">
          Pausar <Trash style={{ width: 22, height: 22 }} />
        </span>
      </motion.div>
      <motion.div
        drag={disabled ? false : 'x'}
        style={{ x }}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.7}
        onDrag={handleDrag}
        onDragEnd={handleEnd}
        whileTap={{ cursor: 'grabbing' }}
        data-bg={bg}
      >
        {children}
      </motion.div>
    </div>
  );
}
