import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeIn } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { ChevronLeft, ChevronRight, FileText, Plus } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import type { Item, Weekday } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { extractTags, deriveTitle, noteColor } from "../../src/domain/notes";
import { useCalendar } from "../../src/features/calendar/useCalendar";
import { ItemCard } from "../../src/features/routines/ItemCard";
import { CreateSheet } from "../../src/features/routines/CreateSheet";
import { ItemOptionsSheet } from "../../src/features/routines/ItemOptionsSheet";
import { usePlan } from "../../src/features/config/pro";
import { byTime, isScheduledOn, timesPerDayOf } from "../../src/domain/lens";
import { groupByDaypart } from "../../src/domain/dayparts";
import { completionCountOf } from "../../src/domain/metrics";
import {
  addDays,
  dayKeyToDate,
  intlLocale,
  recurrenceLabel,
  startOfWeek,
  toDayKey,
  todayKey,
  weekdayOf,
  weekdayShort,
  WEEKDAY_ORDER,
} from "../../src/domain/dates";
import { TAB_BAR_CLEARANCE } from "../../src/shell/AppTabBar";
import { CalendarSkeleton } from "../../src/features/boot/Skeletons";
import { useSkeletonGate } from "../../src/features/boot/useSkeletonGate";

type TypeFilter = "all" | "rutinas" | "habitos" | "eventos";
const TYPE_FILTERS: TypeFilter[] = ["all", "rutinas", "habitos", "eventos"];

// PROYECCIÓN (igual que Rutinas "Hoy" + web): un evento con `date` aparece solo
// en su día; una rutina/hábito se proyecta por weekday con isScheduledOn.
function eventsForDate(items: Item[], date: Date): Item[] {
  const wd = weekdayOf(date);
  const key = toDayKey(date);
  return items.filter((it) => (it.date ? it.date === key : isScheduledOn(it, wd)));
}

// Celdas del mes visible, arrancando el lunes de la 1ª semana; 5 o 6 semanas.
function monthCells(viewMonth: Date): Date[] {
  const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  let cursor = startOfWeek(first);
  const cells: Date[] = [];
  for (let i = 0; i < 42; i++) {
    cells.push(cursor);
    cursor = addDays(cursor, 1);
  }
  if (cells[35].getMonth() !== viewMonth.getMonth()) return cells.slice(0, 35);
  return cells;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function CalendarioScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { items, completions, tags, notes, isLoading, isError, refetch } = useCalendar();
  const showSkeleton = useSkeletonGate(isLoading);
  const { canAddItems } = usePlan();

  const today = todayKey();
  const [viewMonth, setViewMonth] = useState(() => {
    const d = dayKeyToDate(today);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState<string>(today);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Evento cuyo menú de opciones está abierto (mantener apretada la tarjeta).
  // Sin "Editar": el calendario no monta el formulario de edición.
  const [itemMenu, setItemMenu] = useState<Item | null>(null);

  const locked = selected > today; // futuro → no se puede completar (eventos/rutinas)
  const habitLocked = selected !== today; // hábitos: solo hoy se puede marcar/desmarcar

  // Días con al menos un Completion de un hábito → mantuvo racha ("río de fuego").
  const habitIds = useMemo(
    () => new Set(items.filter((it) => it.isHabit).map((it) => it.id)),
    [items],
  );
  const fireDays = useMemo(() => {
    const s = new Set<string>();
    for (const c of completions) if (habitIds.has(c.itemId)) s.add(c.day);
    return s;
  }, [completions, habitIds]);

  const cells = useMemo(() => monthCells(viewMonth), [viewMonth]);
  const weeks = useMemo(() => {
    const out: Date[][] = [];
    for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
    return out;
  }, [cells]);

  // Eventos del día seleccionado, ordenados por hora, filtrados por tipo/tag.
  const selectedDate = dayKeyToDate(selected);
  const dayEvents = useMemo(() => {
    let list = eventsForDate(items, selectedDate).sort(byTime);
    if (typeFilter === "rutinas") list = list.filter((it) => !it.isHabit && !it.date);
    else if (typeFilter === "habitos") list = list.filter((it) => it.isHabit);
    else if (typeFilter === "eventos") list = list.filter((it) => !!it.date);
    if (tagFilter) list = list.filter((it) => (it.tags ?? []).includes(tagFilter));
    return list;
  }, [items, selected, typeFilter, tagFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const allTags = useMemo(() => {
    const s = new Set<string>();
    items.forEach((it) => (it.tags ?? []).forEach((tg) => s.add(tg)));
    notes.forEach((n) => extractTags(n.body).forEach((tg) => s.add(tg)));
    return [...s].sort();
  }, [items, notes]);

  // Notas cuyo cuerpo tiene #tag activo (filtrables desde el calendario).
  const taggedNotes = useMemo(
    () => (tagFilter ? notes.filter((n) => extractTags(n.body).includes(tagFilter)) : []),
    [notes, tagFilter],
  );

  const monthLabel = cap(
    viewMonth.toLocaleDateString(intlLocale(), { month: "long", year: "numeric" }),
  );
  const selectedLabel = cap(
    selectedDate.toLocaleDateString(intlLocale(), { weekday: "long", day: "numeric", month: "long" }),
  );
  const shiftMonth = (delta: number) =>
    setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));

  const bottomPad = TAB_BAR_CLEARANCE + insets.bottom;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>{tr("tabs.tabbar.calendario")}</Text>
      </View>

      {showSkeleton ? (
        // Acá el armazón incluye la barra de mes y la grilla: en esta pantalla el
        // `isLoading` tapa el ScrollView entero, no solo la agenda.
        <View style={styles.flex}>
          <CalendarSkeleton />
        </View>
      ) : isError ? (
        <View style={[styles.center, { paddingBottom: bottomPad }]}>
          <Text style={styles.stateLead}>{tr("tabs.calendario.errorCarga")}</Text>
          <Pressable style={styles.retry} onPress={refetch}>
            <Text style={styles.retryText}>{tr("common.reintentar")}</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Barra de mes */}
          <View style={styles.monthBar}>
            <Pressable onPress={() => shiftMonth(-1)} hitSlop={10} style={styles.navBtn} accessibilityLabel={tr("tabs.calendario.mesAnterior")}>
              <ChevronLeft size={22} color={t.colors.text} />
            </Pressable>
            <Text style={styles.monthTitle}>{monthLabel}</Text>
            <Pressable onPress={() => shiftMonth(1)} hitSlop={10} style={styles.navBtn} accessibilityLabel={tr("tabs.calendario.mesSiguiente")}>
              <ChevronRight size={22} color={t.colors.text} />
            </Pressable>
          </View>

          {/* Encabezado de días de la semana */}
          <View style={styles.weekRow}>
            {WEEKDAY_ORDER.map((d) => (
              <Text key={d} style={styles.weekHead}>
                {weekdayShort(d)}
              </Text>
            ))}
          </View>

          {/* Grilla del mes */}
          <View style={styles.grid}>
            {weeks.map((week, wi) => (
              <View key={wi} style={styles.gridWeek}>
                {week.map((date, col) => {
                  const key = toDayKey(date);
                  const inMonth = date.getMonth() === viewMonth.getMonth();
                  const isToday = key === today;
                  const isSelected = key === selected;
                  const hasEvents = eventsForDate(items, date).length > 0;
                  const fire = fireDays.has(key);
                  const fireLeft = col > 0 && fireDays.has(toDayKey(week[col - 1]));
                  const fireRight = col < 6 && fireDays.has(toDayKey(week[col + 1]));
                  return (
                    <Pressable
                      key={key}
                      style={styles.cell}
                      onPress={() => setSelected(key)}
                      accessibilityLabel={
                        date.getDate() +
                        (hasEvents ? `, ${tr("tabs.calendario.conEventos")}` : "") +
                        (fire ? `, ${tr("tabs.calendario.conRacha")}` : "")
                      }
                    >
                      {/* Río de fuego: fondo cálido que conecta días consecutivos. */}
                      {fire && (
                        <Animated.View
                          entering={FadeIn.duration(240)}
                          style={[
                            styles.river,
                            {
                              borderTopLeftRadius: fireLeft ? 0 : 999,
                              borderBottomLeftRadius: fireLeft ? 0 : 999,
                              borderTopRightRadius: fireRight ? 0 : 999,
                              borderBottomRightRadius: fireRight ? 0 : 999,
                            },
                          ]}
                        />
                      )}
                      <View
                        style={[
                          styles.dayCircle,
                          isSelected && styles.daySelected,
                          !isSelected && isToday && styles.dayToday,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayNum,
                            !inMonth && styles.dayOut,
                            fire && !isSelected && styles.dayFire,
                            isSelected && styles.dayNumSelected,
                            !isSelected && isToday && styles.dayNumToday,
                          ]}
                        >
                          {date.getDate()}
                        </Text>
                      </View>
                      {hasEvents && !fire && !isSelected && <View style={styles.dot} />}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          {/* Filtro por tipo */}
          <View style={styles.pills}>
            {TYPE_FILTERS.map((key) => {
              const on = typeFilter === key;
              return (
                <Pressable
                  key={key}
                  style={[styles.pill, on && styles.pillOn]}
                  onPress={() => setTypeFilter(key)}
                >
                  <Text style={[styles.pillText, on && styles.pillTextOn]}>
                    {tr(`tabs.calendario.filtros.${key}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Filtro por tag */}
          {allTags.length > 0 && (
            <View style={styles.tagRow}>
              {allTags.map((tg) => {
                const on = tagFilter === tg;
                return (
                  <Pressable
                    key={tg}
                    style={[styles.tagChip, on && styles.tagChipOn]}
                    onPress={() => setTagFilter((cur) => (cur === tg ? null : tg))}
                  >
                    <Text style={[styles.tagChipText, on && styles.tagChipTextOn]}>#{tg}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Día seleccionado */}
          <Text style={styles.dayHead}>{selectedLabel}</Text>

          {dayEvents.length === 0 ? (
            <EmptyMini t={t}>
              {tagFilter
                ? tr("tabs.calendario.sinNadaConTag", { tag: tagFilter })
                : tr("tabs.calendario.sinNada")}
            </EmptyMini>
          ) : (
            groupByDaypart(dayEvents).map((g) => (
              <View key={g.label} style={styles.daypart}>
                <Text style={styles.daypartHead}>{g.label}</Text>
                <View style={styles.group}>
                  {g.items.map((it) => (
                    <View key={it.id} style={{ gap: 4 }}>
                      <ItemCard
                        item={it}
                        count={completionCountOf(it.id, selected, completions)}
                        target={timesPerDayOf(it)}
                        tags={tags}
                        day={selected}
                        locked={it.isHabit ? habitLocked : locked}
                        onOptions={setItemMenu}
                      />
                      {it.days && it.days.length > 0 && (
                        <Text style={styles.recur}>
                          {tr("tabs.calendario.seRepite", { dias: recurrenceLabel(it.days) })}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>
              </View>
            ))
          )}

          {/* Notas con el #tag activo → abren el editor. */}
          {tagFilter && taggedNotes.length > 0 && (
            <View style={styles.daypart}>
              <Text style={styles.daypartHead}>
                {tr("tabs.calendario.notasConTag", { tag: tagFilter })}
              </Text>
              <View style={styles.group}>
                {taggedNotes.map((n) => (
                  <Pressable
                    key={n.id}
                    style={styles.noteRow}
                    onPress={() => router.push(`/nota/${n.id}` as never)}
                  >
                    <View style={[styles.noteDot, { backgroundColor: noteColor(n.id) }]} />
                    <FileText size={16} color={t.colors.textFaint} />
                    <Text style={styles.noteText} numberOfLines={1}>
                      {deriveTitle(n.body) || tr("tabs.calendario.notaSinTitulo")}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      )}

      {/* Crear EVENTO de fecha fija en el día seleccionado. Los eventos cuentan
          para el cupo del plan gratis: sin cupo, hoja Pro en vez del formulario. */}
      <Pressable
        style={[styles.fab, { bottom: bottomPad - 8, right: t.spacing.lg }]}
        onPress={() => {
          if (!canAddItems()) return;
          setSheetOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={tr("tabs.calendario.crearEvento")}
      >
        <Plus size={28} color={t.colors.onAccent} />
      </Pressable>

      <CreateSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        nextOrder={items.length}
        tags={tags}
        item={null}
        defaultDate={selected}
      />

      <ItemOptionsSheet item={itemMenu} onClose={() => setItemMenu(null)} />
    </SafeAreaView>
  );
}

function EmptyMini({ t, children }: { t: Theme; children: React.ReactNode }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 40, gap: 6 }}>
      <Text style={{ fontSize: 40, opacity: 0.4 }}>🗓️</Text>
      <Text style={{ color: t.colors.textFaint, fontFamily: brandFonts.body600, textAlign: "center" }}>
        {children}
      </Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    flex: { flex: 1 },
    header: { paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.xl, paddingBottom: t.spacing.sm },
    title: {
      fontSize: t.fontSize.title,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      letterSpacing: t.letterSpacing.tight,
    },
    list: { paddingHorizontal: t.spacing.lg, paddingTop: 4 },

    // Barra de mes
    monthBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: t.spacing.md,
    },
    navBtn: {
      width: 40,
      height: 40,
      borderRadius: t.radius.full,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    monthTitle: { fontSize: t.fontSize.button, fontFamily: brandFonts.h800, color: t.colors.text },

    // Semana / grilla
    weekRow: { flexDirection: "row", marginBottom: 6 },
    weekHead: {
      flex: 1,
      textAlign: "center",
      fontSize: 12,
      fontFamily: brandFonts.h700,
      color: t.colors.textFaint,
      textTransform: "uppercase",
    },
    grid: { gap: 4, marginBottom: t.spacing.lg },
    gridWeek: { flexDirection: "row" },
    cell: { flex: 1, height: 46, alignItems: "center", justifyContent: "center" },
    river: {
      position: "absolute",
      left: 0,
      right: 0,
      top: 7,
      bottom: 7,
      backgroundColor: "rgba(245, 158, 11, 0.18)",
    },
    dayCircle: {
      width: 34,
      height: 34,
      borderRadius: t.radius.full,
      alignItems: "center",
      justifyContent: "center",
    },
    daySelected: { backgroundColor: t.colors.accent },
    dayToday: { borderWidth: 1.5, borderColor: t.colors.accent },
    dayNum: { fontSize: 15, fontFamily: brandFonts.body600, color: t.colors.text },
    dayOut: { color: t.colors.textFaint, opacity: 0.5 },
    dayFire: { color: t.colors.streak, fontFamily: brandFonts.h700 },
    dayNumSelected: { color: t.colors.onAccent, fontFamily: brandFonts.h700 },
    dayNumToday: { color: t.colors.accent, fontFamily: brandFonts.h700 },
    dot: {
      position: "absolute",
      bottom: 5,
      width: 5,
      height: 5,
      borderRadius: 999,
      backgroundColor: t.colors.accent,
    },

    // Filtros
    pills: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm, marginBottom: t.spacing.md },
    pill: {
      height: 36,
      justifyContent: "center",
      paddingHorizontal: 13,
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
    pillText: { fontSize: t.fontSize.body, fontFamily: brandFonts.body600, color: t.colors.textSoft, paddingHorizontal: 9 },
    pillTextOn: { color: t.colors.onAccent },
    tagRow: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm, marginBottom: t.spacing.md },
    tagChip: {
      height: 32,
      justifyContent: "center",
      paddingHorizontal: 11,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    tagChipOn: { backgroundColor: t.colors.accentSoft, borderColor: t.colors.accent },
    tagChipText: { fontSize: t.fontSize.meta, fontFamily: brandFonts.h700, color: t.colors.textSoft, paddingHorizontal: 4 },
    tagChipTextOn: { color: t.colors.accentText },

    // Agenda del día
    dayHead: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      marginBottom: t.spacing.md,
    },
    daypart: { marginBottom: t.spacing.lg },
    daypartHead: {
      fontSize: 13,
      fontFamily: brandFonts.h700,
      color: t.colors.textFaint,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: t.spacing.sm,
    },
    group: { gap: t.spacing.sm },
    recur: { fontSize: t.fontSize.meta, fontFamily: brandFonts.body600, color: t.colors.textFaint, paddingLeft: t.spacing.sm },
    noteRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.sm,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.md,
      paddingVertical: 12,
      paddingHorizontal: t.spacing.lg,
    },
    noteDot: { width: 8, height: 8, borderRadius: 999 },
    noteText: { flex: 1, fontSize: t.fontSize.card, fontFamily: brandFonts.h700, color: t.colors.text },

    // Estados
    center: { flex: 1, alignItems: "center", justifyContent: "center", gap: t.spacing.md, padding: t.spacing.xxl },
    stateLead: { fontSize: t.fontSize.button, fontFamily: brandFonts.h700, color: t.colors.text, textAlign: "center" },
    retry: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: t.radius.md, backgroundColor: t.colors.surface2 },
    retryText: { color: t.colors.textSoft, fontFamily: brandFonts.h700 },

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
  });
