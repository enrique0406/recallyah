import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Reorder } from 'framer-motion';
import { useStore } from '@/data/store';
import { useTags } from '@/data/tagStore';
import { tagInk } from '@/domain/tags';
import { colorBackground } from '@/shared/tagBg';
import { useStoreCatalog } from '@/features/store/useStoreCatalog';
import ColorPickerModal from '@/features/store/ColorPickerModal';
import type { Item, RoutineFilter } from '@/domain/types';
import { byTime, isScheduledOn } from '@/domain/lens';
import { dayKeyToDate, weekdayOf } from '@/domain/dates';
import { connectionStreak } from '@/domain/pet';
import { groupByDaypart } from '@/domain/dayparts';
import { TEMPLATES, type TemplateBlock } from '@/domain/templates';
import RoutineRow from '@/features/routines/components/RoutineRow';
import ItemCard from '@/features/routines/components/ItemCard';
import SwipeRow from '@/shared/ui/SwipeRow';
import CreateSheet from '@/features/routines/components/CreateSheet';
import EmptyMini from '@/shared/ui/EmptyMini';
import { Plus, Sparkles, Sunrise, Sunset, Dumbbell, Palette } from '@/shared/ui/icons';
import TagOptionsModal from '@/features/routines/components/TagOptionsModal';
import { useDoneToday } from '@/shared/hooks/useDoneToday';
import { useCompleteCheck } from '@/shared/hooks/useCompleteCheck';
import { playRemove } from '@/data/sound';
import { formatDayLine } from '@/shared/utils/dateFormatters';
import { useToday } from '@/shared/hooks/useToday';
import { FlameIcon } from '@/shared/ui/FlameIcon';
import WeekStrip from '@/features/routines/components/WeekStrip';
import { notifyInfo } from '@/shared/ui/toast';
import GestureTutorial from '@/features/routines/components/GestureTutorial';
import ItemOptionsModal from '@/features/routines/components/ItemOptionsModal';
import { useOnboardingGoalCard } from '@/features/onboarding/useOnboardingGoalCard';
import { GoalToast, NextHorizonCard } from '@/features/onboarding/GoalCard';

// Ícono por plantilla (SVG, no emoji). Por id de TEMPLATES.
const TPL_ICONS: Record<string, typeof Sparkles> = {
  morning: Sunrise,
  'after-work': Sunset,
  gym: Dumbbell,
};

type Lens = RoutineFilter | 'tags';
// Opciones en columnas (Oscar, oct 2026): Horario · Libre · Filtrar. Se quitaron
// las pastillas Hoy y Semana: la vista del día es la de siempre (ninguna opción
// marcada) y tocar la opción activa vuelve a ella. "Filtrar" es la vista de
// #etiquetas de siempre. Igual que el móvil.
const FILTERS: { key: Lens; labelKey: string }[] = [
  { key: 'horario', labelKey: 'tabs.rutinas.filtros.horario' },
  { key: 'libre', labelKey: 'tabs.rutinas.filtros.libre' },
  { key: 'tags', labelKey: 'tabs.rutinas.filtros.filtrar' },
];

export default function RoutinesScreen() {
  const { t } = useTranslation();
  const items = useStore((s) => s.items);
  const addItem = useStore((s) => s.addItem);
  const archiveItem = useStore((s) => s.archiveItem);
  const reorderItems = useStore((s) => s.reorderItems);
  // Mismo gesto que Hábitos y Calendario: swipe a la derecha abre el medio-modal
  // (suma +1, suena y deja seguir contando); swipe a la izquierda archiva.
  const completeCheck = useCompleteCheck();

  const tags = useTags((s) => s.tags);
  const colorOf = useTags((s) => s.colorOf);
  const updateTagColor = useTags((s) => s.updateTagColor);
  const updateTagSkin = useTags((s) => s.updateTagSkin);
  const { ownedSkus } = useStoreCatalog();
  const navigate = useNavigate();

  // Mantener presionada una etiqueta abre su menú (igual que la app).
  const [tagMenu, setTagMenu] = useState<string | null>(null);
  const pressTimer = useRef<number | null>(null);
  const pressFired = useRef(false);
  const startPress = (name: string) => {
    pressFired.current = false;
    pressTimer.current = window.setTimeout(() => {
      pressFired.current = true;
      setTagMenu(name);
    }, 350);
  };
  const endPress = () => {
    if (pressTimer.current != null) window.clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };

  const [filter, setFilter] = useState<Lens>('hoy');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Etiqueta cuyo estilo se está editando (abre el picker de color). Null = cerrado.
  const [stylingTag, setStylingTag] = useState<string | null>(null);
  // Menú de mantener presionado y pedido de edición (id + contador para re-pedir).
  const [optionsFor, setOptionsFor] = useState<Item | null>(null);
  // Item que se edita en el formulario (igual que la app). Null = crear.
  const [editItem, setEditItem] = useState<Item | null>(null);
  // Tarjeta semanal de la meta del cuestionario (igual que la app).
  const goal = useOnboardingGoalCard();

  // Día que se mira. Hoy se actualiza solo a medianoche; si estaba mirando hoy,
  // la selección sigue al día nuevo.
  const today = useToday();
  const [selectedDay, setSelectedDay] = useState(today);
  const prevToday = useRef(today);
  useEffect(() => {
    if (prevToday.current === today) return;
    const before = prevToday.current;
    setSelectedDay((sel) => (sel === before ? today : sel));
    prevToday.current = today;
  }, [today]);
  const isSelectedToday = selectedDay === today;
  // Derivados del string (no de un Date guardado): un Date es mutable y el React
  // Compiler no puede memoizar sobre él.
  const selectedDate = useMemo(() => dayKeyToDate(selectedDay), [selectedDay]);
  const wd = useMemo(() => weekdayOf(dayKeyToDate(selectedDay)), [selectedDay]);

  // Racha de la llama: días SEGUIDOS abriendo la app (como Duolingo).
  const appDays = useStore((s) => s.appDays);
  // Sin memo: es una cuenta corta y así también se recalcula al pasar la medianoche.
  const streak = connectionStreak(appDays);

  // Días con algún hábito completado → círculo naranja en la tira (igual que el móvil).
  const completions = useStore((s) => s.completions);
  const fireDays = useMemo(() => {
    const habitIds = new Set(items.filter((it) => it.isHabit).map((it) => it.id));
    return new Set(completions.filter((c) => habitIds.has(c.itemId)).map((c) => c.day));
  }, [items, completions]);

  const doneToday = useDoneToday(selectedDay);
  // Igual que el móvil: no se completa en el futuro, y un hábito solo hoy.
  const lockedFor = (it: Item) => (it.isHabit ? selectedDay !== today : selectedDay > today);

  // Igual que la app: `active` = rutinas/hábitos (sin fecha fija) para las lentes;
  // la vista del día ("hoy") suma los EVENTOS con fecha de ese día.
  const scheduled = useMemo(() => items.filter((it) => !it.archived), [items]);
  const active = useMemo(() => scheduled.filter((it) => !it.date), [scheduled]);

  // Progreso de HOY por etiqueta: de los ítems con ese tag programados hoy,
  // cuántos están hechos. Alimenta los cuadros de la sección de tags.
  const tagStats = useMemo(() => {
    const todays = active.filter((it) => isScheduledOn(it, wd));
    return tags.map((t) => {
      const c = colorOf(t.name);
      const its = todays.filter((it) => (it.tags ?? []).includes(t.name));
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
        list = scheduled.filter((it) => (it.date ? it.date === selectedDay : isScheduledOn(it, wd)));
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
  }, [active, scheduled, filter, wd, selectedDay, tagFilter]);

  const nextOrder = active.length;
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
      onSwipeRight={() => {
        if (!lockedFor(item)) completeCheck(item, selectedDay);
        else if (selectedDay > today) notifyInfo(t('rutina.diaFuturo'), { duration: 2500 });
      }}
      onSwipeLeft={() => confirmArchive(item)}
      onLongPress={() => setOptionsFor(item)}
    >
      <ItemCard item={item} showLens={filter !== 'hoy'} day={selectedDay} locked={lockedFor(item)} />
    </SwipeRow>
  );

  // Deslizar a la izquierda pausa (archiva) con confirmación, como la app.
  const confirmArchive = (item: Item) => {
    if (!window.confirm(`${t('routines.item.pausarTitulo')}\n\n${t('routines.item.pausarMensaje')}`)) return;
    playRemove();
    archiveItem(item.id);
  };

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
        text: t(b.text),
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
      {/* Fila superior única: Hoy · Racha · (Monedas · IA, globales y flotantes
          a la derecha). En otro día "Hoy" desaparece y no se reemplaza; la racha
          no depende del día. La zona mide SIEMPRE lo mismo. */}
      <header className="screen-header">
        <div className="rt-top">
          {isSelectedToday && <div className="screen-title">{t('common.hoy')}</div>}
          {/* TODO(Fase 5): tocar la racha abre la pantalla de rachas y amigos. */}
          <div className="rt-streak" aria-label={t('tabs.rutinas.rachaA11y', { count: streak })}>
            <FlameIcon size={32} />
            <span aria-hidden="true">{streak}</span>
          </div>
        </div>
        <div className="rt-dateline">
          {isSelectedToday
            ? t('tabs.rutinas.hoyEs', { fecha: formatDayLine(selectedDate) })
            : formatDayLine(selectedDate)}
        </div>
      </header>

      <WeekStrip
        today={today}
        selected={selectedDay}
        onSelect={(day) => {
          setSelectedDay(day);
          setFilter('hoy');
        }}
        items={scheduled}
        fireDays={fireDays}
      />

      <div className="pills pills--cols">
        {FILTERS.map((f) => {
          const on = filter === f.key;
          return (
            <button
              key={f.key}
              className={`pill ${on ? 'active' : ''}`}
              aria-pressed={on}
              onClick={() => {
                // Tocar la activa vuelve a la vista del día.
                setFilter(on ? 'hoy' : f.key);
                setTagFilter(null); // cambiar de lente limpia el filtro por tag
              }}
            >
              {t(f.labelKey)}
            </button>
          );
        })}
      </div>

      {goal.visible && goal.progress ? (
        <GoalToast progress={goal.progress} line={goal.line} leaving={goal.leaving} onDismiss={goal.dismiss} />
      ) : goal.askNext ? (
        <NextHorizonCard onPick={goal.pickNext} picking={goal.picking} />
      ) : null}

      {filter === 'tags' ? (
        // Sección #tags: un cuadro grande por etiqueta (fondo del color del tag)
        // con su progreso de hoy. Tocar uno muestra sus ítems en la lente "Hoy".
        tagStats.length === 0 ? (
          <EmptyMini>{t('tabs.rutinas.sinEtiquetas')}</EmptyMini>
        ) : (
          <>
          <p className="tag-hint">{t('tabs.rutinas.hintEtiquetas')}</p>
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
                  onClick={() => {
                    if (!pressFired.current) goToTag();
                  }}
                  onPointerDown={() => startPress(s.name)}
                  onPointerUp={endPress}
                  onPointerLeave={endPress}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setTagMenu(s.name);
                  }}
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
                    aria-label={t('tabs.rutinas.estiloDe', { name: s.name })}
                    title={t('rutina.etiqueta.cambiarEstilo')}
                  >
                    <Palette size={15} />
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
          </>
        )
      ) : scheduled.length === 0 ? (
        <EmptyTemplates onPick={applyTemplate} />
      ) : visible.length === 0 ? (
        <EmptyMini>{t('tabs.rutinas.sinNada')}</EmptyMini>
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
              showLens
              reorderable
              onComplete={() => completeCheck(item)}
              onArchive={() => confirmArchive(item)}
              onOptions={() => setOptionsFor(item)}
            />
          ))}
        </Reorder.Group>
      ) : grouped ? (
        // Hoy / Horario: dividido por franja del día.
        groupByDaypart(visible).map((g) => (
          <section className="daypart" key={g.key}>
            <h3 className="daypart-head">{t(g.labelKey)}</h3>
            <div className="routine-list">{g.items.map(renderCard)}</div>
          </section>
        ))
      ) : (
        // Semana: lista plana.
        <div className="routine-list">{visible.map(renderCard)}</div>
      )}

      {optionsFor && (
        <ItemOptionsModal
          item={optionsFor}
          onClose={() => setOptionsFor(null)}
          onEdit={(it) => {
            setEditItem(it);
            setSheetOpen(true);
          }}
        />
      )}

      {/* Mini tutorial de gestos: solo la primera vez. */}
      <GestureTutorial />

      <button
        className="fab"
        onClick={() => {
          setEditItem(null);
          setSheetOpen(true);
        }} aria-label={t('tabs.rutinas.crear')}>
        <Plus />
      </button>

      <CreateSheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setEditItem(null);
        }}
        onCreate={addItem}
        nextOrder={nextOrder}
        item={editItem}
      />

      {tagMenu && (
        <TagOptionsModal
          name={tagMenu}
          itemCount={scheduled.filter((it) => (it.tags ?? []).includes(tagMenu)).length}
          onClose={() => setTagMenu(null)}
        />
      )}

      {stylingTag && (
        <ColorPickerModal
          title={t('tabs.rutinas.estiloDe', { name: stylingTag })}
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
  const { t } = useTranslation();
  return (
    <div className="empty rt-empty">
      <div className="rt-empty__head">
        <div className="rt-empty__title-row">
          <div className="empty-lead">{t('tabs.rutinas.plantillas.titulo')}</div>
          <img src="/chatbot-icon.png" alt="" aria-hidden="true" className="rt-empty__mark" />
        </div>
        <div className="empty-sub">{t('tabs.rutinas.plantillas.subtitulo')}</div>
      </div>

      <div className="rt-empty__tpls">
        {TEMPLATES.map((tpl) => {
          const Icon = TPL_ICONS[tpl.id] ?? Sparkles;
          return (
            <button key={tpl.id} className="tpl-card" onClick={() => onPick(tpl.blocks)}>
              <span className="tpl-ico" aria-hidden="true">
                <Icon size={22} />
              </span>
              <span className="tpl-body">
                <div className="tpl-title">{t(tpl.title)}</div>
                <div className="tpl-count">
                  {t('tabs.rutinas.plantillas.bloques', { count: tpl.blocks.length })}
                </div>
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
