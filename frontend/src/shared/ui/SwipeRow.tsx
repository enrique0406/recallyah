import { useRef, useState } from 'react';
import { motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { Check, Trash } from '@/shared/ui/icons';

interface Props {
  children: React.ReactNode;
  onSwipeRight: () => void; // palomear
  onSwipeLeft: () => void; // archivar
  disabled?: boolean; // se apaga mientras se reordena (long-press)
  // Mantener presionado (~450 ms, o clic derecho en computadora): menú de
  // opciones, igual que la app (editar, archivar, borrar).
  onLongPress?: () => void;
}

const LONG_PRESS_MS = 450;

function haptic() {
  if ('vibrate' in navigator) navigator.vibrate(12);
}

const THRESHOLD = 96;

// Fila deslizable. Derecha = palomear (verde), izquierda = borrar (rojo).
export default function SwipeRow({ children, onSwipeRight, onSwipeLeft, disabled, onLongPress }: Props) {
  const x = useMotionValue(0);
  const [bg, setBg] = useState<'done' | 'del' | null>(null);

  // Pista de fondo según dirección del arrastre.
  const leftOpacity = useTransform(x, [0, 60], [0, 1]);
  const rightOpacity = useTransform(x, [-60, 0], [1, 0]);

  // Long-press: se cancela si el dedo se mueve (es un swipe o un scroll).
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const cancelPress = () => {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  const pressHandlers = onLongPress
    ? {
        onPointerDown: (e: React.PointerEvent) => {
          fired.current = false;
          start.current = { x: e.clientX, y: e.clientY };
          cancelPress();
          timer.current = window.setTimeout(() => {
            fired.current = true;
            haptic();
            onLongPress();
          }, LONG_PRESS_MS);
        },
        onPointerMove: (e: React.PointerEvent) => {
          const s = start.current;
          if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) cancelPress();
        },
        onPointerUp: cancelPress,
        onPointerCancel: cancelPress,
        onContextMenu: (e: React.MouseEvent) => {
          e.preventDefault();
          cancelPress();
          onLongPress();
        },
        // Si el long-press ya abrió el menú, el clic que sigue no debe abrir nada más.
        onClickCapture: (e: React.MouseEvent) => {
          if (fired.current) {
            e.stopPropagation();
            e.preventDefault();
            fired.current = false;
          }
        },
      }
    : {};

  const handleDrag = (_: unknown, info: PanInfo) => {
    cancelPress();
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
    <div className="swipe-wrap" {...pressHandlers}>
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
