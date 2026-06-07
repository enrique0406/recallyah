import { useMemo, useState } from 'react';
import { Reorder } from 'framer-motion';
import { useStore } from '../data/store';
import type { Item, RoutineFilter } from '../domain/types';
import { isScheduledOn } from '../domain/lens';
import { todayKey, weekdayOf } from '../domain/dates';
import { TEMPLATES, blocksToItems } from '../domain/templates';
import RoutineRow from '../components/RoutineRow';
import CreateSheet from '../components/CreateSheet';
import EmptyMini from '../components/EmptyMini';
import { Plus, Sparkles, Sunrise, Sunset, Dumbbell } from '../components/icons';

// Ícono por plantilla (SVG, no emoji). Por id de TEMPLATES.
const TPL_ICONS: Record<string, typeof Sparkles> = {
  morning: Sunrise,
  'after-work': Sunset,
  gym: Dumbbell,
};

const FILTERS: { key: RoutineFilter; label: string }[] = [
  { key: 'hoy', label: 'Hoy' },
  { key: 'semana', label: 'Semana' },
  { key: 'horario', label: 'Horario' },
  { key: 'libre', label: 'Libre' },
];

function byTime(a: Item, b: Item) {
  const ta = a.startTime ?? '99:99';
  const tb = b.startTime ?? '99:99';
  if (ta !== tb) return ta < tb ? -1 : 1;
  return a.order - b.order;
}

export default function RoutinesScreen() {
  const items = useStore((s) => s.items);
  const completions = useStore((s) => s.completions);
  const addItem = useStore((s) => s.addItem);
  const addItems = useStore((s) => s.addItems);
  const updateItem = useStore((s) => s.updateItem);
  const archiveItem = useStore((s) => s.archiveItem);
  const toggleCompletion = useStore((s) => s.toggleCompletion);
  const reorderItems = useStore((s) => s.reorderItems);

  const [filter, setFilter] = useState<RoutineFilter>('hoy');
  const [sheetOpen, setSheetOpen] = useState(false);

  const tKey = todayKey();
  const wd = weekdayOf(new Date());
  const doneToday = useMemo(
    () => new Set(completions.filter((c) => c.day === tKey).map((c) => c.itemId)),
    [completions, tKey],
  );

  const active = useMemo(() => items.filter((it) => !it.archived), [items]);

  // Las 4 lentes son consultas de solo lectura sobre la misma tabla Item (§4).
  const visible = useMemo(() => {
    let list: Item[];
    switch (filter) {
      case 'hoy':
        list = active.filter((it) => isScheduledOn(it, wd));
        break;
      case 'semana':
        list = active.filter((it) => it.days && it.days.length > 0);
        break;
      case 'horario':
        list = active.filter((it) => !!it.startTime);
        break;
      case 'libre':
        list = active.filter((it) => !it.startTime && (!it.days || it.days.length === 0));
        break;
    }
    return [...list].sort(filter === 'libre' ? (a, b) => a.order - b.order : byTime);
  }, [active, filter, wd]);

  const nextOrder = active.length;
  const showEmpty = active.length === 0;

  const handleReorder = (reordered: Item[]) => {
    reorderItems(reordered.map((it) => it.id));
  };

  return (
    <div className="screen">
      <header className="screen-header">
        <div className="screen-title">Hoy</div>
        <div className="screen-sub">
          {new Date().toLocaleDateString('es-CR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </div>
      </header>

      <div className="pills">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={`pill ${filter === f.key ? 'active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {showEmpty ? (
        <EmptyTemplates
          onPick={(blocks) => addItems(blocksToItems(blocks, nextOrder))}
        />
      ) : visible.length === 0 ? (
        <EmptyMini>Nada en esta lente todavía.</EmptyMini>
      ) : (
        <Reorder.Group
          axis="y"
          values={visible}
          onReorder={handleReorder}
          as="div"
          className="routine-list"
        >
          {visible.map((item) => (
            <RoutineRow
              key={item.id}
              item={item}
              done={doneToday.has(item.id)}
              showLens={filter !== 'hoy'}
              reorderable={filter === 'libre'}
              onToggle={() => toggleCompletion(item.id)}
              onArchive={() => archiveItem(item.id)}
              onUpdate={(patch) => updateItem(item.id, patch)}
            />
          ))}
        </Reorder.Group>
      )}

      <button className="fab" onClick={() => setSheetOpen(true)} aria-label="Crear">
        <Plus />
      </button>

      <CreateSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onCreate={addItem}
        nextOrder={nextOrder}
      />
    </div>
  );
}

function EmptyTemplates({
  onPick,
}: {
  onPick: (blocks: typeof TEMPLATES[number]['blocks']) => void;
}) {
  return (
    <div className="empty rt-empty">
      <div className="rt-empty__head">
        <div className="rt-empty__title-row">
          <div className="empty-lead">Arrancá en un toque</div>
          <img src="/chatbot-icon.png" alt="" aria-hidden="true" className="rt-empty__mark" />
        </div>
        <div className="empty-sub">
          Elegí una plantilla y soltá bloques ya armados. Todo es editable después.
        </div>
      </div>

      <div className="rt-empty__tpls">
        {TEMPLATES.map((t) => {
          const Icon = TPL_ICONS[t.id] ?? Sparkles;
          return (
            <button key={t.id} className="tpl-card" onClick={() => onPick(t.blocks)}>
              <span className="tpl-ico" aria-hidden="true">
                <Icon size={22} />
              </span>
              <span className="tpl-body">
                <div className="tpl-title">{t.title}</div>
                <div className="tpl-count">{t.blocks.length} bloques</div>
              </span>
              <span className="tpl-add" aria-hidden="true">
                <Plus size={20} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
