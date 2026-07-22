import { useMemo, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { Reorder } from 'framer-motion';
import { useStore } from '@/data/store';
import { useTags } from '@/data/tagStore';
import { tagInk } from '@/domain/tags';
import { colorBackground } from '@/shared/tagBg';
import { useStoreCatalog } from '@/features/store/useStoreCatalog';
import ColorPickerModal from '@/features/store/ColorPickerModal';
import type { Item, RoutineFilter } from '@/domain/types';
import { byTime, isScheduledOn } from '@/domain/lens';
import { weekdayOf } from '@/domain/dates';
import { groupByDaypart } from '@/domain/dayparts';
import { TEMPLATES, type TemplateBlock } from '@/domain/templates';
import RoutineRow from '@/features/routines/components/RoutineRow';
import ItemCard from '@/features/routines/components/ItemCard';
import SwipeRow from '@/shared/ui/SwipeRow';
import CreateSheet from '@/features/routines/components/CreateSheet';
import EmptyMini from '@/shared/ui/EmptyMini';
import { Plus, Sparkles, Sunrise, Sunset, Dumbbell, Trash, Palette } from '@/shared/ui/icons';
import { useDoneToday } from '@/shared/hooks/useDoneToday';
import { useCompleteCheck } from '@/shared/hooks/useCompleteCheck';
import { playRemove } from '@/data/sound';
import { formatToday } from '@/shared/utils/dateFormatters';

// Ícono por plantilla (SVG, no emoji). Por id de TEMPLATES.
const TPL_ICONS: Record<string, typeof Sparkles> = {
  morning: Sunrise,
  'after-work': Sunset,
  gym: Dumbbell,
};

type Lens = RoutineFilter | 'tags';
const FILTERS: { key: Lens; label: string }[] = [
  { key: 'hoy', label: 'Hoy' },
  { key: 'semana', label: 'Semana' },
  { key: 'horario', label: 'Horario' },
  { key: 'libre', label: 'Libre' },
  { key: 'tags', label: '#tags' },
];

export default function RoutinesScreen() {
  const items = useStore((s) => s.items);
  const addItem = useStore((s) => s.addItem);
  const updateItem = useStore((s) => s.updateItem);
  const setItemTags = useStore((s) => s.setItemTags);
  const archiveItem = useStore((s) => s.archiveItem);
  const reorderItems = useStore((s) => s.reorderItems);
  // Mismo gesto que Hábitos y Calendario: swipe a la derecha abre el medio-modal
  // (suma +1, suena y deja seguir contando); swipe a la izquierda archiva.
  const completeCheck = useCompleteCheck();

  const tags = useTags((s) => s.tags);
  const colorOf = useTags((s) => s.colorOf);
  const deleteTag = useTags((s) => s.deleteTag);
  const updateTagColor = useTags((s) => s.updateTagColor);
  const updateTagSkin = useTags((s) => s.updateTagSkin);
  const { ownedSkus } = useStoreCatalog();
  const navigate = useNavigate();

  // Borra una etiqueta. Si hay eventos con ese tag, PREGUNTA aparte si también
  // querés borrarlos (Aceptar) o solo quitarles la etiqueta (Cancelar).
  const removeTag = (name: string) => {
    if (!window.confirm(`¿Eliminar la etiqueta #${name}?`)) return;
    const tagged = items.filter((it) => !it.archived && (it.tags ?? []).includes(name));
    if (tagged.length > 0) {
      const alsoDelete = window.confirm(
        `${tagged.length} ${tagged.length === 1 ? 'evento tiene' : 'eventos tienen'} #${name}.\n\n` +
          `Aceptar: borrar también ${tagged.length === 1 ? 'ese evento' : 'esos eventos'}.\n` +
          `Cancelar: mantenerlos (solo se les quita la etiqueta).`,
      );
      if (alsoDelete) tagged.forEach((it) => archiveItem(it.id));
    }
    deleteTag(name);
  };

  const [filter, setFilter] = useState<Lens>('hoy');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Etiqueta cuyo estilo se está editando (abre el picker de color). Null = cerrado.
  const [stylingTag, setStylingTag] = useState<string | null>(null);

  const wd = weekdayOf(new Date());
  const doneToday = useDoneToday();

  // Los EVENTOS de fecha fija (it.date) viven SOLO en el calendario: se excluyen
  // de todas las lentes de Rutinas.
  const active = useMemo(() => items.filter((it) => !it.archived && !it.date), [items]);

  // Progreso de HOY por etiqueta: de los ítems con ese tag programados hoy,
  // cuántos están hechos. Alimenta los cuadros de la sección de tags.
  const tagStats = useMemo(() => {
    const today = active.filter((it) => isScheduledOn(it, wd));
    return tags.map((t) => {
      const c = colorOf(t.name);
      const its = today.filter((it) => (it.tags ?? []).includes(t.name));
      const done = its.filter((it) => doneToday.has(it.id)).length;
      return { name: t.name, color: c.value, rgb: c.rgb, ink: tagInk(c.rgb), done, total: its.length };
    });
  }, [tags, active, wd, doneToday, colorOf]);

  // Las 4 lentes son consultas de solo lectura sobre la misma tabla Item (§4).
  const visible = useMemo(() => {
    if (filter === 'tags') return [] as Item[];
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
    if (tagFilter) list = list.filter((it) => (it.tags ?? []).includes(tagFilter));
    return [...list].sort(filter === 'libre' ? (a, b) => a.order - b.order : byTime);
  }, [active, filter, wd, tagFilter]);

  const nextOrder = active.length;
  const showEmpty = active.length === 0;
  // "Hoy" y "Horario" se dividen por franja (Mañana/Tarde/Noche/Sin hora) y van
  // ordenadas por hora (sin hora al final). Las demás lentes quedan en lista.
  const grouped = filter === 'hoy' || filter === 'horario';

  const handleReorder = (reordered: Item[]) => {
    reorderItems(reordered.map((it) => it.id));
  };

  // Tarjeta de rutina (sin reordenar): se usa en las vistas agrupadas/planas.
  const renderCard = (item: Item) => (
    <SwipeRow
      key={item.id}
      onSwipeRight={() => completeCheck(item)}
      onSwipeLeft={() => {
        playRemove();
        archiveItem(item.id);
      }}
    >
      <ItemCard
        item={item}
        done={doneToday.has(item.id)}
        onUpdate={(patch) => updateItem(item.id, patch)}
        onSetTags={(names) => setItemTags(item.id, names)}
        showLens={filter !== 'hoy'}
      />
    </SwipeRow>
  );

  // Aplica una plantilla: rutea los tags al sistema NUEVO (crea el tag si hay
  // cupo y lo adjunta vía item.tags), en vez del campo `tag` legado. Cada bloque
  // va por addItem (camino resiliente que enlaza item_tags sin carrera).
  const applyTemplate = (blocks: TemplateBlock[]) => {
    const tagsApi = useTags.getState();
    [...new Set(blocks.map((b) => b.tag).filter((t): t is string => !!t))].forEach(
      (name) => tagsApi.createTag(name),
    );
    blocks.forEach((b, i) => {
      const tags = b.tag && tagsApi.find(b.tag) ? [b.tag] : undefined;
      addItem({
        text: b.text,
        startTime: b.startTime,
        days: b.days,
        isHabit: false,
        order: nextOrder + i,
        archived: false,
        tags,
      });
    });
  };

  return (
    <div className="screen">
      <header className="screen-header">
        <div className="screen-title">Hoy</div>
        <div className="screen-sub">{formatToday()}</div>
      </header>

      <div className="pills">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={`pill ${filter === f.key ? 'active' : ''}`}
            onClick={() => {
              setFilter(f.key);
              setTagFilter(null); // cambiar de lente limpia el filtro por tag
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filter === 'tags' ? (
        // Sección #tags: un cuadro grande por etiqueta (fondo del color del tag)
        // con su progreso de hoy. Tocar uno muestra sus ítems en la lente "Hoy".
        tagStats.length === 0 ? (
          <EmptyMini>Todavía no tenés etiquetas.</EmptyMini>
        ) : (
          <div className="tag-grid">
            {tagStats.map((s) => {
              const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
              const goToTag = () => {
                setTagFilter(s.name);
                setFilter('hoy');
              };
              return (
                <div
                  key={s.name}
                  className="tag-bigcard"
                  style={{ ...colorBackground(s.color, s.rgb), color: s.ink } as CSSProperties}
                  role="button"
                  tabIndex={0}
                  onClick={goToTag}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      goToTag();
                    }
                  }}
                >
                  <button
                    type="button"
                    className="tag-bigcard__style"
                    style={{ color: s.ink }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setStylingTag(s.name);
                    }}
                    aria-label={`Estilo de #${s.name}`}
                    title="Cambiar color y estilo"
                  >
                    <Palette size={15} />
                  </button>
                  <button
                    type="button"
                    className="tag-bigcard__del"
                    style={{ color: s.ink }}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeTag(s.name);
                    }}
                    aria-label={`Eliminar #${s.name}`}
                    title="Eliminar etiqueta"
                  >
                    <Trash size={15} />
                  </button>
                  <span className="tag-bigcard__name">#{s.name}</span>
                  <span className="tag-bigcard__count">
                    {s.done}/{s.total}
                  </span>
                  <span className="tag-bigcard__bar">
                    <span style={{ width: `${pct}%`, background: s.ink }} />
                  </span>
                </div>
              );
            })}
          </div>
        )
      ) : showEmpty ? (
        <EmptyTemplates onPick={applyTemplate} />
      ) : visible.length === 0 ? (
        <EmptyMini>Nada en esta lente todavía.</EmptyMini>
      ) : filter === 'libre' ? (
        // Libre: lista reordenable (drag).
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
              showLens
              reorderable
              onComplete={() => completeCheck(item)}
              onArchive={() => {
                playRemove();
                archiveItem(item.id);
              }}
              onUpdate={(patch) => updateItem(item.id, patch)}
              onSetTags={(names) => setItemTags(item.id, names)}
            />
          ))}
        </Reorder.Group>
      ) : grouped ? (
        // Hoy / Horario: dividido por franja del día.
        groupByDaypart(visible).map((g) => (
          <section className="daypart" key={g.label}>
            <h3 className="daypart-head">{g.label}</h3>
            <div className="routine-list">{g.items.map(renderCard)}</div>
          </section>
        ))
      ) : (
        // Semana: lista plana.
        <div className="routine-list">{visible.map(renderCard)}</div>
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

      {stylingTag && (
        <ColorPickerModal
          title={`Estilo de #${stylingTag}`}
          tagName={stylingTag}
          current={colorOf(stylingTag).value}
          takenColors={new Set(tags.map((t) => t.color))}
          ownedSkus={ownedSkus}
          currentSkinId={tags.find((t) => t.name === stylingTag)?.skinId ?? null}
          onPick={(color) => {
            updateTagColor(stylingTag, color);
            setStylingTag(null);
          }}
          onEquipSkin={(id) => updateTagSkin(stylingTag, id)}
          onClose={() => setStylingTag(null)}
          onLocked={() => {
            setStylingTag(null);
            navigate('/tienda');
          }}
        />
      )}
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
