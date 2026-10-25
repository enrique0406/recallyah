import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EmptyGecko } from "../../src/components/EmptyGecko";
import { useQuery } from "@tanstack/react-query";
import { useRouter, type Href } from "expo-router";
import { SNAPSHOT_KEY, fetchSnapshot } from "../../src/features/habits/api";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Dumbbell, Palette, Plus, Sparkles, Sunrise, Sunset } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import type { Item, Tag } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { vw } from "../../src/theme/scale";
import { tagCardInk } from "../../src/theme/theme";
import { TagTexture } from "../../src/theme/TagTexture";
import { brandFonts } from "../../src/theme/fonts";
import { hexToRgb } from "../../src/features/habits/tags";
import { WeekStrip } from "../../src/features/calendar/WeekStrip";
import { eventsForDate, habitFireDays } from "../../src/domain/calendar";
import { useRoutines } from "../../src/features/routines/useRoutines";
import { useItemMutations } from "../../src/features/routines/mutations";
import { CreateSheet } from "../../src/features/routines/CreateSheet";
import { ItemCard } from "../../src/features/routines/ItemCard";
import { TagOptionsSheet } from "../../src/features/routines/TagOptionsSheet";
import { ItemOptionsSheet } from "../../src/features/routines/ItemOptionsSheet";
import { useStylePicker } from "../../src/features/store/stylePicker";
import { skinById } from "../../src/features/skins/catalog";
import { hueOf, resolveRoles } from "../../src/features/skins/derive";
import { CategoryCard } from "../../src/features/skins/CategoryCard";
import { FREE_KIND_LIMITS, itemKind, usePlan } from "../../src/features/config/pro";
import { RoutinesSkeleton } from "../../src/features/boot/Skeletons";
import { useSkeletonGate } from "../../src/features/boot/useSkeletonGate";
import { TEMPLATES } from "../../src/domain/templates";
import { byTime, timesPerDayOf, type RoutineFilter } from "../../src/domain/lens";
import { groupByDaypart } from "../../src/domain/dayparts";
import { countOf } from "../../src/domain/metrics";
import { dayKeyToDate, formatDayLine } from "../../src/domain/dates";
import { useToday } from "../../src/features/calendar/useToday";
import { useConnStreak } from "../../src/features/habits/useConnStreak";
import { FlameIcon } from "../../src/components/FlameIcon";
import { TAB_BAR_CLEARANCE } from "../../src/shell/AppTabBar";
import { NextHorizonCard } from "../../src/features/onboarding/NextHorizonCard";
import { OnboardingGoalToast } from "../../src/features/onboarding/OnboardingGoalToast";
import { useOnboardingGoalCard } from "../../src/features/onboarding/useOnboardingGoalCard";
import { GestureTutorial } from "../../src/features/routines/GestureTutorial";
import { GymClassesList } from "../../src/features/gym/GymClassesList";
import { useGymClasses } from "../../src/features/gym/useGymClasses";
import { NewClassBanner, useUnseenClasses } from "../../src/features/gym/NewClassBanner";

type Lens = RoutineFilter | "tags" | "clases";

// Fila de la lista virtualizada: o una cabecera de franja, o una tarjeta.
type Row = { kind: "head"; label: string } | { kind: "card"; item: Item };
// Opciones en columnas (Oscar, oct 2026): Horario · Libre · Filtrar. Se quitaron
// las pastillas Hoy y Semana: la vista del día es la de siempre (ninguna opción
// marcada) y tocar la opción activa vuelve a ella. "Filtrar" es la vista de
// #etiquetas de siempre.
const FILTERS: Lens[] = ["horario", "libre", "tags"];
const FILTER_LABEL: Record<string, string> = {
  horario: "tabs.rutinas.filtros.horario",
  libre: "tabs.rutinas.filtros.libre",
  tags: "tabs.rutinas.filtros.filtrar",
  clases: "tabs.rutinas.filtros.clases",
};

const TPL_ICONS: Record<string, typeof Sparkles> = {
  morning: Sunrise,
  "after-work": Sunset,
  gym: Dumbbell,
};

export default function RutinasScreen() {
  const t = useTheme();
  const router = useRouter();
  const { t: tr } = useTranslation();
  const { width } = useWindowDimensions();
  const styles = useMemo(() => makeStyles(t, width), [t, width]);
  const insets = useSafeAreaInsets();
  const { active, scheduled, tags, index, completions, doneToday, isLoading, isError, refetch } =
    useRoutines();
  const showSkeleton = useSkeletonGate(isLoading);
  const goal = useOnboardingGoalCard(!showSkeleton);
  const today = useToday();
  const streak = useConnStreak(today);
  const [selectedDay, setSelectedDay] = useState(today);
  // Si estaba mirando "hoy" y pasa la medianoche, la selección sigue al día nuevo
  // (si estaba mirando otro día, se queda donde está).
  const prevToday = useRef(today);
  useEffect(() => {
    if (prevToday.current === today) return;
    const before = prevToday.current;
    setSelectedDay((sel) => (sel === before ? today : sel));
    prevToday.current = today;
  }, [today]);
  const selectedDate = dayKeyToDate(selectedDay);
  const isSelectedToday = selectedDay === today;
  const { createItem, createItemsBatch } = useItemMutations();
  const { canAddItems, isPro } = usePlan();
  const openStyle = useStylePicker();

  const [filter, setFilter] = useState<Lens>("hoy");
  // Cuarta opción: solo existe si el gimnasio le envió clases a esta persona.
  const gymClasses = useGymClasses();
  const hasClasses = (gymClasses.data?.classes.length ?? 0) > 0;
  const classesPending = gymClasses.data?.pending ?? 0;
  const filters: Lens[] = hasClasses ? [...FILTERS, "clases"] : FILTERS;
  const { unseen: unseenClasses, markSeen: markClassesSeen } = useUnseenClasses(gymClasses.data?.classes ?? []);
  useEffect(() => {
    if (filter === "clases" && gymClasses.isFetched && !hasClasses) setFilter("hoy");
  }, [filter, gymClasses.isFetched, hasClasses]);
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editItem, setEditItem] = useState<Item | null>(null);
  // Etiqueta cuyo menú de opciones está abierto (+ cuántos eventos la usan).
  const [tagMenu, setTagMenu] = useState<{ tag: Tag; items: number } | null>(null);
  const [itemMenu, setItemMenu] = useState<Item | null>(null);
  const fireDays = useMemo(
    () => habitFireDays(scheduled, completions),
    [scheduled, completions],
  );
  // Días salvados con protector (video o pago): círculo azul en la tira (Parte 2.1.8).
  const { data: snap } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const shieldDays = useMemo(() => new Set(snap?.streakSaves ?? []), [snap?.streakSaves]);
  const locked = selectedDay > today;
  const habitLocked = selectedDay !== today;

  // Crear cuesta un cupo del plan: si no queda, `canAddItems` abre la hoja Pro
  // con el aviso de tope y NO se abre el formulario (nada de escribir para nada).
  // El cupo es POR TIPO: se valida al guardar, cuando ya se eligió el tipo.
  const openCreate = () => {
    setEditItem(null);
    setSheetOpen(true);
  };
  // Estable: es una prop de cada ItemCard (ver renderCard).
  const openEdit = useCallback((it: Item) => {
    setEditItem(it);
    setSheetOpen(true);
  }, []);
  const closeSheet = () => {
    setSheetOpen(false);
    setEditItem(null);
  };

  // Progreso de hoy por etiqueta (para los cuadros de #tags). `items` es el total
  // de eventos que la tienen (no solo los de hoy): es lo que se borraría con ella.
  const tagStats = useMemo(() => {
    const todayItems = eventsForDate(scheduled, new Date());
    return tags.map((tg) => {
      const its = todayItems.filter((it) => (it.tags ?? []).includes(tg.name));
      const done = its.filter((it) => doneToday.has(it.id)).length;
      return {
        tag: tg,
        name: tg.name,
        color: tg.color,
        ink: tagCardInk(hexToRgb(tg.color)).text,
        done,
        total: its.length,
        items: scheduled.filter((it) => (it.tags ?? []).includes(tg.name)).length,
      };
    });
  }, [tags, scheduled, doneToday]);

  // Las 4 lentes = consultas sobre la misma tabla Item.
  const visible = useMemo(() => {
    if (filter === "tags" || filter === "clases") return [] as Item[];
    let list: Item[];
    switch (filter) {
      case "hoy":
        // Rutinas/hábitos del weekday + eventos con `date` de ese día.
        list = eventsForDate(scheduled, selectedDate);
        break;
      case "semana":
        list = active.filter((it) => it.days && it.days.length > 0);
        break;
      case "horario":
        list = active.filter((it) => !!it.startTime);
        break;
      case "libre":
      default:
        list = active.filter((it) => !it.startTime && (!it.days || it.days.length === 0));
        break;
    }
    if (tagFilter) list = list.filter((it) => (it.tags ?? []).includes(tagFilter));
    return [...list].sort(filter === "libre" ? (a, b) => a.order - b.order : byTime);
  }, [active, scheduled, filter, selectedDate, tagFilter]);

  const showEmpty = scheduled.length === 0;
  const grouped = filter === "hoy" || filter === "horario";
  const bottomPad = TAB_BAR_CLEARANCE + insets.bottom;

  // La lista va VIRTUALIZADA (FlatList), no en un ScrollView: antes montaba las
  // ~70 tarjetas de golpe —cada una con su gesture handler y su check animado—
  // y ese costo se pagaba entero al entrar a la sección.
  //
  // Como la lista es agrupada (por franja horaria), se APLANA a filas: cada
  // cabecera de franja es una fila más. Así la FlatList puede virtualizar todo.
  const rows = useMemo<Row[]>(() => {
    if (filter === "tags" || filter === "clases") return [];
    if (!grouped) return visible.map((item) => ({ kind: "card", item }));
    const out: Row[] = [];
    for (const g of groupByDaypart(visible)) {
      out.push({ kind: "head", label: g.label });
      for (const item of g.items) out.push({ kind: "card", item });
    }
    return out;
  }, [filter, grouped, visible]);

  // Card memoizada de verdad: `onEdit` es una ref ESTABLE (antes era una closure
  // nueva por card en cada render → el React.memo de ItemCard nunca acertaba) y el
  // conteo sale del índice en O(1) (antes: un escaneo lineal de las ~950
  // completions POR CARD Y POR RENDER).
  const renderCard = useCallback(
    (item: Item) => (
      <ItemCard
        key={item.id}
        item={item}
        count={countOf(index, item.id, selectedDay)}
        target={timesPerDayOf(item)}
        tags={tags}
        onEdit={openEdit}
        onOptions={setItemMenu}
        showLens={filter !== "hoy"}
        day={selectedDay}
        locked={item.isHabit ? habitLocked : locked}
      />
    ),
    [index, selectedDay, tags, openEdit, filter, habitLocked, locked],
  );

  // Cabecera de franja ("Mañana", "Tarde"…) o tarjeta. El separador de la lista
  // pone el aire: antes lo daban los `gap` de los contenedores que ya no existen.
  const renderRow = useCallback(
    ({ item: row }: { item: Row }) =>
      row.kind === "head" ? (
        <Text style={styles.daypartHead}>{row.label}</Text>
      ) : (
        renderCard(row.item)
      ),
    [renderCard, styles.daypartHead],
  );

  const keyExtractor = useCallback(
    (row: Row) => (row.kind === "head" ? `head:${row.label}` : row.item.id),
    [],
  );

  // Aplica una plantilla: crea todos sus bloques de una vez (createItemsBatch
  // resuelve los tags del lote una sola vez y crea los items en paralelo —
  // ver el comentario en mutations.ts). Antes era un `for` con `await
  // createItem(...)` bloque a bloque: cada uno pagaba su propio round-trip
  // secuencial, y en una red real (no localhost) 3-4 bloques del onboarding
  // se sentían como que la app no respondía por varios segundos.
  // Plan gratis (2 rutinas · 5 hábitos · 3 eventos): cada plantilla crea 1 rutina y
  // 2 hábitos (Oscar, 17 oct), sin pasar del cupo que quede; el resto de los bloques
  // se deja afuera. Pro crea todos los bloques como rutinas.
  const templateSlots = (n: number) => {
    if (isPro) return { routines: n, habits: 0 };
    const usedR = active.filter((it) => itemKind(it) === "routine").length;
    const usedH = active.filter((it) => itemKind(it) === "habit").length;
    const routines = Math.min(n, 1, Math.max(0, FREE_KIND_LIMITS.routine - usedR));
    const habits = Math.min(n - routines, 2, Math.max(0, FREE_KIND_LIMITS.habit - usedH));
    return { routines, habits };
  };
  const templateCount = (n: number) => {
    const { routines, habits } = templateSlots(n);
    return routines + habits;
  };
  const applyTemplate = async (all: (typeof TEMPLATES)[number]["blocks"]) => {
    const { routines, habits } = templateSlots(all.length);
    const blocks = all.slice(0, routines + habits);
    if (!blocks.length || !canAddItems(blocks.length)) return;
    await createItemsBatch(
      blocks.map((b, i) => ({
        input: {
          text: tr(b.text),
          startTime: b.startTime,
          days: b.days,
          isHabit: i >= routines,
          order: active.length + i,
          archived: false,
        },
        tags: b.tag ? [b.tag] : [],
      })),
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Fila superior única: Hoy · Racha · (Monedas · IA, globales y flotantes
          a la derecha). En otro día "Hoy" desaparece y no se reemplaza; la
          racha no depende del día. La zona mide SIEMPRE lo mismo. */}
      <View style={styles.header}>
        <View style={styles.topRow}>
          {isSelectedToday ? (
            <Text style={styles.title} numberOfLines={1}>
              {tr("common.hoy")}
            </Text>
          ) : null}
          {/* Tocar la racha abre la pantalla de la racha y amigos (Parte 6). */}
          <Pressable
            style={styles.streak}
            onPress={() => router.push("/racha" as unknown as Href)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={tr("tabs.rutinas.rachaA11y", { count: streak })}
          >
            <FlameIcon size={Math.round(styles.streakNum.fontSize * 1.35)} />
            <Text style={styles.streakNum}>{streak}</Text>
          </Pressable>
        </View>
        <Text style={styles.dateLine} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {isSelectedToday
            ? tr("tabs.rutinas.hoyEs", { fecha: formatDayLine(selectedDate) })
            : formatDayLine(selectedDate)}
        </Text>
      </View>

      <WeekStrip
        selected={selectedDay}
        onSelect={(day) => {
          setSelectedDay(day);
          setFilter("hoy");
        }}
        items={scheduled}
        fireDays={fireDays}
        shieldDays={shieldDays}
      />

      {/* Tres columnas del mismo ancho, en un wrap de altura fija. */}
      <View style={[styles.pillsWrap, styles.pills]}>
        {filters.map((key) => {
          const on = filter === key;
          return (
            <Pressable
              key={key}
              style={[styles.pill, on && styles.pillOn, filters.length > 3 && { paddingHorizontal: 4 }]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => {
                // Tocar la activa vuelve a la vista del día.
                setFilter(on ? "hoy" : key);
                setTagFilter(null);
              }}
            >
              <Text
                style={[styles.pillText, on && styles.pillTextOn, filters.length > 3 && { fontSize: (StyleSheet.flatten(styles.pillText).fontSize ?? 15) * 0.86, paddingHorizontal: 0 }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {tr(FILTER_LABEL[key])}
                {key === "clases" && classesPending > 0 ? ` · ${classesPending}` : ""}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {filter !== "clases" ? (
        <NewClassBanner
          unseen={unseenClasses}
          onDismiss={markClassesSeen}
          onOpen={() => {
            markClassesSeen();
            setFilter("clases");
            setTagFilter(null);
          }}
        />
      ) : null}

      {goal.visible && goal.progress ? (
        <View style={styles.goalSlot}>
          <OnboardingGoalToast
            progress={goal.progress}
            line={goal.line}
            leaving={goal.leaving}
            onDismiss={goal.dismiss}
          />
        </View>
      ) : goal.askNext ? (
        <View style={styles.goalSlot}>
          <NextHorizonCard onPick={goal.pickNext} picking={goal.picking} />
        </View>
      ) : null}

      {showSkeleton ? (
        // Armazón de la lista (no una ruedita): las tarjetas aparecen donde ya
        // estaba su hueco, así que al llegar el snapshot la pantalla no salta.
        <View style={styles.flex}>
          <RoutinesSkeleton />
        </View>
      ) : isError ? (
        <View style={[styles.center, { paddingBottom: bottomPad }]}>
          <Text style={styles.stateLead}>{tr("tabs.rutinas.errorCarga")}</Text>
          <Pressable style={styles.retry} onPress={refetch}>
            <Text style={styles.retryText}>{tr("common.reintentar")}</Text>
          </Pressable>
        </View>
      ) : filter === "clases" ? (
        <GymClassesList bottomPad={bottomPad} />
      ) : filter === "tags" ? (
        // Lente #tags: son 5 cuadros, no hace falta virtualizar.
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad }]}
          showsVerticalScrollIndicator={false}
        >
          {tagStats.length === 0 ? (
            <EmptyMini t={t}>{tr("tabs.rutinas.sinEtiquetas")}</EmptyMini>
          ) : (
            <>
              <Text style={styles.tagHint}>{tr("tabs.rutinas.hintEtiquetas")}</Text>
              <View style={styles.tagGrid}>
                {tagStats.map((s) => {
                  const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
                  // Skin equipado del tag (backend). Si hay, el cuadro lo renderiza
                  // (matiz = color del tag); si no, el cuadro plano + textura.
                  const skinId = s.tag.skinId ?? null;
                  const skin = skinId ? skinById(skinId) : null;
                  const iconColor = skin ? resolveRoles(skin, hueOf(s.color)).text : s.ink;
                  return (
                    // El cuadro es un View (no un Pressable): así el botón de
                    // paleta es HERMANO del área de filtro, no hijo — tocarlo no
                    // dispara el filtro (RN no tiene stopPropagation de press).
                    <View key={s.name} style={[styles.tagCard, skin ? null : { backgroundColor: s.color }]}>
                      {skin ? (
                        // Skin: dibuja fondo + contenido legible por sí mismo.
                        <CategoryCard
                          skin={skin}
                          hue={hueOf(s.color)}
                          label={s.name}
                          progress={{ done: s.done, total: s.total }}
                          style={styles.tagCardFillSkin}
                        />
                      ) : (
                        <>
                          {/* Textura del color sobre TODO el cuadro, recortada a las esquinas. */}
                          <View
                            style={[StyleSheet.absoluteFill, { borderRadius: t.radius.lg, overflow: "hidden" }]}
                            pointerEvents="none"
                          >
                            <TagTexture hex={s.color} rgb={hexToRgb(s.color)} />
                          </View>
                          <View style={styles.tagCardFill}>
                            <Text style={[styles.tagName, { color: s.ink }]} numberOfLines={1}>
                              #{s.name}
                            </Text>
                            <Text style={[styles.tagCount, { color: s.ink }]}>
                              {s.done}/{s.total}
                            </Text>
                            <View style={styles.tagBar}>
                              <View style={[styles.tagBarFill, { width: `${pct}%`, backgroundColor: s.ink }]} />
                            </View>
                          </View>
                        </>
                      )}
                      {/* Área de filtro: cubre el cuadro. Tap = filtrar, apretar = opciones.
                          Va sobre el contenido (transparente) para no duplicarlo. */}
                      <Pressable
                        style={StyleSheet.absoluteFill}
                        onPress={() => {
                          setTagFilter(s.name);
                          setFilter("hoy");
                        }}
                        onLongPress={() => setTagMenu({ tag: s.tag, items: s.items })}
                        delayLongPress={350}
                      />
                      {/* Cambiar color/estilo/skin. Hermano del área de filtro → no filtra. */}
                      <Pressable
                        style={styles.tagStyleBtn}
                        onPress={() => openStyle(s.tag, tags)}
                        hitSlop={8}
                        accessibilityLabel={tr("tabs.rutinas.estiloDe", { name: s.name })}
                      >
                        <Palette size={16} color={iconColor} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </ScrollView>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={keyExtractor}
          renderItem={renderRow}
          style={styles.flex}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad }]}
          showsVerticalScrollIndicator={false}
          // Entrar a la sección ya no monta las ~70 tarjetas: se crean las que
          // entran en pantalla y el resto llega al hacer scroll.
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          removeClippedSubviews
          ListEmptyComponent={
            showEmpty ? (
              <EmptyTemplates t={t} onPick={applyTemplate} countFor={templateCount} />
            ) : (
              <EmptyMini t={t}>{tr("tabs.rutinas.sinNada")}</EmptyMini>
            )
          }
        />
      )}

      {/* FAB */}
      <Pressable
        style={[styles.fab, { bottom: bottomPad - 8, right: t.spacing.lg }]}
        onPress={openCreate}
        accessibilityRole="button"
        accessibilityLabel={tr("tabs.rutinas.crear")}
      >
        <Plus size={28} color={t.colors.onAccent} />
      </Pressable>

      <CreateSheet
        visible={sheetOpen}
        onClose={closeSheet}
        nextOrder={active.length}
        tags={tags}
        item={editItem}
      />

      <TagOptionsSheet
        tag={tagMenu?.tag ?? null}
        itemCount={tagMenu?.items ?? 0}
        onClose={() => setTagMenu(null)}
      />

      <ItemOptionsSheet
        item={itemMenu}
        onEdit={itemMenu?.tags.includes("gym") ? undefined : openEdit}
        onClose={() => setItemMenu(null)}
      />

      {/* Mini tutorial de gestos: solo la primera vez. */}
      <GestureTutorial ready={!showSkeleton} />
    </SafeAreaView>
  );
}

function EmptyMini({ children }: { t: Theme; children: React.ReactNode }) {
  return <EmptyGecko>{children}</EmptyGecko>;
}

function EmptyTemplates({
  t,
  onPick,
  countFor,
}: {
  t: Theme;
  onPick: (blocks: (typeof TEMPLATES)[number]["blocks"]) => void;
  countFor: (n: number) => number;
}) {
  const { t: tr } = useTranslation();
  const s = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={{ gap: 14 }}>
      <View style={{ marginBottom: 4 }}>
        <Text style={s.emptyLead}>{tr("tabs.rutinas.plantillas.titulo")}</Text>
        <Text style={s.sub}>{tr("tabs.rutinas.plantillas.subtitulo")}</Text>
      </View>
      {TEMPLATES.map((tpl) => {
        const Icon = TPL_ICONS[tpl.id] ?? Sparkles;
        return (
          <Pressable key={tpl.id} style={s.tplCard} onPress={() => onPick(tpl.blocks)}>
            <View style={s.tplIco}>
              <Icon size={22} color={t.colors.accentText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.tplTitle}>{tr(tpl.title)}</Text>
              <Text style={s.tplCount}>
                {tr("tabs.rutinas.plantillas.bloques", { count: countFor(tpl.blocks.length) })}
              </Text>
            </View>
            <Plus size={20} color={t.colors.accentText} />
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (t: Theme, width = 390) => {
  // ~37 dp en un teléfono de 390 de ancho: las lentes se sentían chicas, así que
  // se agrandan (alto y tipografía) sin dejar de ser RELATIVAS al ancho del
  // celular (vw), con piso/techo táctil para que no se disparen en tablets.
  const pillH = vw(width, 0.095, { min: 33, max: 44 });
  const pillFs = vw(width, 0.037, { min: 12, max: 16 });
  const pillPadX = vw(width, 0.032, { min: 10, max: 15 });
  const pillTextPad = vw(width, 0.018, { min: 6, max: 8 });
  // Respiro entre las lentes y la lista/eventos (antes iban pegados).
  const pillGap = vw(width, 0.028, { min: 8, max: 14 });
  // Línea de fecha: un poco más grande que el subtítulo de antes y con la fuente
  // del título (Bricolage 800). Relativa al ancho para que quepa en UNA fila.
  const dateLineFs = vw(width, 0.052, { min: 17, max: 22 });
  const streakFs = vw(width, 0.062, { min: 21, max: 27 });

  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    flex: { flex: 1 },
    header: { paddingHorizontal: t.spacing.lg, paddingTop: 8, paddingBottom: t.spacing.sm },
    // Alto fijo y centrado con las monedas y la IA (flotan en top+12, 42 de
    // alto). El padding derecho les deja su lugar.
    topRow: {
      height: 50,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingRight: 150,
    },
    streak: { flexDirection: "row", alignItems: "center", gap: 0 },
    streakNum: {
      marginLeft: -3, // pegado a la llama, lejos de las monedas
      fontSize: streakFs,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      letterSpacing: t.letterSpacing.tight,
      includeFontPadding: false,
    },
    dateLine: {
      fontSize: dateLineFs,
      fontFamily: brandFonts.h800,
      color: t.colors.textSoft,
      letterSpacing: t.letterSpacing.tight,
      lineHeight: Math.round(dateLineFs * 1.3),
      includeFontPadding: true,
      marginTop: 2,
    },
    title: {
      fontSize: t.fontSize.title,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      letterSpacing: t.letterSpacing.tight,
      // Bricolage 800 tiene glifos altos: sin lineHeight/padding holgados Android
      // clipa las mayúsculas y las colas. Reservamos de más (mejor que sobre).
      lineHeight: Math.round(t.fontSize.title * 1.35),
      includeFontPadding: true,
      paddingVertical: 2,
    },
    sub: { fontSize: t.fontSize.body, fontFamily: brandFonts.body, color: t.colors.textSoft, marginTop: 2, textTransform: "capitalize" },

    pillsWrap: {
      height: pillH,
      flexGrow: 0,
      flexShrink: 0,
      marginTop: 6,
      marginBottom: pillGap,
    },
    pills: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: t.spacing.lg,
      gap: t.spacing.sm,
    },
    pill: {
      flex: 1,
      alignItems: "center",
      height: pillH,
      justifyContent: "center",
      paddingHorizontal: pillPadX,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    pillOn: {
      backgroundColor: t.colors.accent,
      borderColor: t.colors.accent,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.accentDeep,
    },
    pillText: {
      fontSize: pillFs,
      fontFamily: brandFonts.body600,
      color: t.colors.textSoft,
      // Reserva horizontal: Bricolage en Android a veces mide de menos y clipa
      // el último glifo en texto auto-ancho. El padding propio del Text le da aire.
      paddingHorizontal: pillTextPad,
    },
    pillTextOn: { color: t.colors.onAccent },

    goalSlot: {
      paddingHorizontal: t.spacing.lg,
      paddingBottom: t.spacing.md,
    },

    // `gap` separa las filas de la lista aplanada (antes ese aire lo daban los
    // contenedores de grupo, que ya no existen: ahora cada fila es un item).
    list: { paddingHorizontal: t.spacing.lg, paddingTop: 0, gap: t.spacing.sm },
    group: { gap: t.spacing.sm },
    daypart: { marginBottom: t.spacing.lg },
    daypartHead: {
      fontSize: 13,
      fontFamily: brandFonts.h700,
      color: t.colors.textFaint,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      // Aire ANTES de cada franja (separa un grupo del anterior).
      marginTop: t.spacing.md,
    },

    center: { flex: 1, alignItems: "center", justifyContent: "center", gap: t.spacing.md, padding: t.spacing.xxl },
    stateLead: { fontSize: t.fontSize.button, fontFamily: brandFonts.h700, color: t.colors.text, textAlign: "center" },
    retry: {
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.surface2,
    },
    retryText: { color: t.colors.textSoft, fontFamily: brandFonts.h700 },

    // Tag grid
    tagHint: {
      fontSize: 12,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      marginBottom: 10,
    },
    // #tags: rejilla de DOS columnas que crece hacia abajo (antes era una sola
    // fila horizontal). `space-between` deja el aire entre columnas y `rowGap`
    // separa las filas; cada cuadro ocupa ~48% para que entren dos por fila.
    tagGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: 10,
    },
    tagCard: {
      flexBasis: "48%",
      minHeight: 104,
      borderRadius: t.radius.lg,
      overflow: "hidden",
    },
    tagCardFill: {
      flex: 1,
      padding: t.spacing.lg,
      gap: t.spacing.sm,
      justifyContent: "space-between",
    },
    tagCardFillSkin: { flex: 1, borderRadius: t.radius.lg },
    tagStyleBtn: {
      position: "absolute",
      top: 8,
      right: 8,
      width: 30,
      height: 30,
      borderRadius: 999,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.35)",
    },
    tagName: { fontSize: 16, fontFamily: brandFonts.h800, paddingRight: 34 },
    tagCount: { fontSize: 26, fontFamily: brandFonts.h800, marginTop: "auto" },
    tagBar: { height: 6, borderRadius: 999, backgroundColor: "rgba(0,0,0,0.14)", overflow: "hidden" },
    tagBarFill: { height: "100%", borderRadius: 999 },

    // FAB
    fab: {
      position: "absolute",
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: t.colors.accent,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.accentDeep,
      alignItems: "center",
      justifyContent: "center",
      ...t.shadow.raised,
    },

    // Templates empty
    emptyLead: { fontSize: 22, fontFamily: brandFonts.h800, color: t.colors.text, letterSpacing: -0.3 },
    tplCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.md,
      padding: 14,
      ...t.shadow.card,
    },
    tplIco: {
      width: 44,
      height: 44,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    tplTitle: { fontSize: t.fontSize.card, fontFamily: brandFonts.h700, color: t.colors.text },
    tplCount: { fontSize: 13, color: t.colors.textFaint, marginTop: 2 },
  });
};
