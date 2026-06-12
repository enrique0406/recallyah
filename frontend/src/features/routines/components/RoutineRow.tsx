import { memo, useRef, useState } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import type { Item } from '@/domain/types';
import ItemCard from '@/features/routines/components/ItemCard';
import SwipeRow from '@/shared/ui/SwipeRow';

interface Props {
  item: Item;
  done: boolean;
  showLens: boolean;
  reorderable: boolean;
  onToggle: () => void;
  onArchive: () => void;
  onUpdate: (patch: Partial<Item>) => void;
  onSetTags: (names: string[]) => void;
}

const LONG_PRESS_MS = 240;

// Fila de rutina: swipe horizontal (palomear/archivar) + long-press para
// arrastrar verticalmente y reordenar. Las dos gestiones no compiten: el
// long-press apaga el swipe mientras dura el arrastre.
function RoutineRow({
  item,
  done,
  showLens,
  reorderable,
  onToggle,
  onArchive,
  onUpdate,
  onSetTags,
}: Props) {
  const controls = useDragControls();
  const [dragging, setDragging] = useState(false);
  const timer = useRef<number | null>(null);

  const clear = () => {
    if (timer.current != null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!reorderable) return;
    const ev = e;
    timer.current = window.setTimeout(() => {
      if ('vibrate' in navigator) navigator.vibrate(18);
      setDragging(true);
      controls.start(ev);
    }, LONG_PRESS_MS);
  };

  return (
    <Reorder.Item
      value={item}
      as="div"
      dragListener={false}
      dragControls={controls}
      onDragEnd={() => setDragging(false)}
      onPointerDown={onPointerDown}
      onPointerUp={clear}
      onPointerCancel={clear}
      style={{ position: 'relative', zIndex: dragging ? 5 : 1 }}
      whileDrag={{ scale: 1.03, boxShadow: 'var(--shadow-pop)' }}
    >
      <SwipeRow disabled={dragging} onSwipeRight={onToggle} onSwipeLeft={onArchive}>
        <ItemCard
          item={item}
          done={done}
          onToggle={onToggle}
          onUpdate={onUpdate}
          onSetTags={onSetTags}
          showLens={showLens}
        />
      </SwipeRow>
    </Reorder.Item>
  );
}

export default memo(RoutineRow);
