import { useMemo, useState } from "react";
import { useRouter, type Href } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import type { Completion, Item } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { isScheduledOn, timesPerDayOf } from "../../domain/lens";
import { intlLocale, toDayKey, weekdayOf } from "../../domain/dates";
import { stripTags } from "./tags";
import { fetchSnapshot, SNAPSHOT_KEY } from "./api";

// Modal "Progreso" de Hábitos (spec 3.1.5; Oscar, 15 oct: POR MES, ~30 cuadritos,
// 15 por fila como habitos-v2-ejemplo.png). Cada cuadrito es un día del mes con el
// PROMEDIO de cumplimiento de los hábitos que existían ese día; los días que no
// llegaron quedan vacíos y cada mes nuevo arranca vacío. Tono según el %: todos
// cumplidos = el más oscuro. "más detalles" (3.1.6): TODOS los hábitos, cada uno
// con su nombre y los cuadritos del mes debajo, y un selector para cambiar de mes.

type Month = { y: number; m: number }; // m: 0–11

function monthDays(mo: Month): Date[] {
  const n = new Date(mo.y, mo.m + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => new Date(mo.y, mo.m, i + 1));
}
const monthIndex = (mo: Month) => mo.y * 12 + mo.m;
const fromIndex = (i: number): Month => ({ y: Math.floor(i / 12), m: i % 12 });

// El color de cada día es FIJO: cuenta los hábitos que existían ESE día. Uno nuevo
// suma desde que se creó (los días anteriores no cambian) y uno archivado sigue
// contando en los días pasados hasta su último registro.
function dayRatio(habits: Item[], counts: Map<string, number>, date: Date, lastDay: Map<string, string>): number | null {
  const key = toDayKey(date);
  const wd = weekdayOf(date);
  const due = habits.filter(
    (h) =>
      isScheduledOn(h, wd) &&
      h.createdAt.slice(0, 10) <= key &&
      (!h.archived || key <= (lastDay.get(h.id) ?? "")),
  );
  if (due.length === 0) return null;
  const sum = due.reduce((acc, h) => acc + Math.min(1, (counts.get(`${h.id}|${key}`) ?? 0) / timesPerDayOf(h)), 0);
  return sum / due.length;
}

export function Progress90({ habits, completions }: { habits: Item[]; completions: Completion[] }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();
  const { data: snap } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const allHabits = useMemo(() => (snap?.items ?? []).filter((it) => it.isHabit), [snap?.items]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of completions) m.set(`${c.itemId}|${c.day}`, c.count ?? 1);
    return m;
  }, [completions]);
  const lastDay = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of completions) if ((c.count ?? 1) > 0 && (m.get(c.itemId) ?? "") < c.day) m.set(c.itemId, c.day);
    return m;
  }, [completions]);

  const now = new Date();
  const todayKey = toDayKey(now);
  const current = monthIndex({ y: now.getFullYear(), m: now.getMonth() });
  const firstKey = allHabits.map((h) => h.createdAt.slice(0, 7)).sort()[0];

  const [gridW, setGridW] = useState(0);
  const cell = Math.floor((gridW - GAP * 14) / 15);
  // Oscar (16 oct): la tarjeta muestra los ÚLTIMOS 90 DÍAS (90 cuadros, 15 por
  // fila), en gris hasta que haya hábitos cumplidos. El detalle sigue por mes.
  const cells = Array.from({ length: 90 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 89 + i);
    return dayRatio(allHabits, counts, d, lastDay);
  });
  // Oscar (16 oct): tocar Progreso abre una sección completa, no una hoja.
  return (
    <Pressable style={styles.card} onPress={() => router.push("/progreso" as unknown as Href)} accessibilityRole="button">
      <Text style={styles.kicker}>{tr("general.habitos.progreso")}</Text>
      {/* Tamaño en píxeles medido (15 por fila): con width en % + aspectRatio,
          Android reservaba el lugar pero no pintaba los cuadros. */}
      <View style={styles.grid} onLayout={(e) => setGridW(e.nativeEvent.layout.width)}>
        {gridW > 0
          ? cells.map((r, i) => (
              <View
                key={i}
                style={{ width: cell, height: cell, borderRadius: Math.round(cell / 4), backgroundColor: cellColor(t, r) }}
              />
            ))
          : null}
      </View>
      <Text style={[styles.more, styles.moreWrap]}>{tr("general.habitos.masDetalles")}</Text>
    </Pressable>
  );
}

/** Sección completa de Progreso: todos los hábitos, cada uno con su mes, y flechas de mes. */
export function ProgressDetail() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { data: snap } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const allHabits = useMemo(() => (snap?.items ?? []).filter((it) => it.isHabit), [snap?.items]);
  const habits = useMemo(() => allHabits.filter((h) => !h.archived).sort((a, b) => a.order - b.order), [allHabits]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of snap?.completions ?? []) m.set(c.itemId + "|" + c.day, c.count ?? 1);
    return m;
  }, [snap?.completions]);
  const now = new Date();
  const todayKey = toDayKey(now);
  const current = monthIndex({ y: now.getFullYear(), m: now.getMonth() });
  const firstKey = allHabits.map((h) => h.createdAt.slice(0, 7)).sort()[0];
  const first = firstKey ? monthIndex({ y: Number(firstKey.slice(0, 4)), m: Number(firstKey.slice(5, 7)) - 1 }) : current;
  const [month, setMonth] = useState(current);
  const mo = fromIndex(month);
  const label = new Date(mo.y, mo.m, 1).toLocaleDateString(intlLocale(), { month: "long", year: "numeric" });
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
      <View style={styles.switch}>
        <Pressable onPress={() => setMonth((m) => Math.max(first, m - 1))} disabled={month <= first} hitSlop={8} style={styles.switchBtn}>
          <ChevronLeft size={20} color={month <= first ? t.colors.border : t.colors.text} />
        </Pressable>
        <Text style={styles.switchText}>{label.charAt(0).toUpperCase() + label.slice(1)}</Text>
        <Pressable onPress={() => setMonth((m) => Math.min(current, m + 1))} disabled={month >= current} hitSlop={8} style={styles.switchBtn}>
          <ChevronRight size={20} color={month >= current ? t.colors.border : t.colors.text} />
        </Pressable>
      </View>
      {habits.length === 0 ? <Text style={styles.empty}>{tr("general.habitos.progreso")}</Text> : null}
      {habits.map((h) => (
        <HabitMonth key={h.id} habit={h} counts={counts} days={monthDays(mo)} todayKey={todayKey} />
      ))}
    </ScrollView>
  );
}

function HabitMonth({ habit, counts, days, todayKey }: { habit: Item; counts: Map<string, number>; days: Date[]; todayKey: string }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const cells = days.map((d) => {
    const key = toDayKey(d);
    if (key > todayKey || !isScheduledOn(habit, weekdayOf(d)) || habit.createdAt.slice(0, 10) > key) return null;
    return Math.min(1, (counts.get(`${habit.id}|${key}`) ?? 0) / timesPerDayOf(habit));
  });
  const done = cells.filter((c) => c != null && c >= 1).length;
  // Mismo arreglo que la tarjeta: tamaño medido en píxeles (15 por fila).
  const [gridW, setGridW] = useState(0);
  const cell = Math.floor((gridW - GAP * 14) / 15);
  const tag = habit.tags?.[0];
  return (
    <View style={styles.row}>
      <View style={styles.rowHead}>
        <Text style={styles.rowName} numberOfLines={1}>
          {stripTags(habit.text) || habit.text}
          {tag ? <Text style={styles.rowTag}>{`  #${tag}`}</Text> : null}
        </Text>
        <Text style={styles.rowTotal}>{tr("general.habitos.deTotal", { done, total: days.length })}</Text>
      </View>
      <View style={styles.grid} onLayout={(e) => setGridW(e.nativeEvent.layout.width)}>
        {gridW > 0
          ? cells.map((r, i) => (
              <View key={i} style={{ width: cell, height: cell, borderRadius: Math.round(cell / 4), backgroundColor: cellColor(t, r) }} />
            ))
          : null}
      </View>
    </View>
  );
}

// Todos cumplidos = el color pleno del tema; menos = más claro; nada = gris.
const GAP = 5;

function cellColor(t: Theme, r: number | null): string {
  // Gris visible desde el inicio (Oscar): el día sin cumplir o sin datos.
  // (t.colors.border casi no se distinguía del fondo crema de la tarjeta.)
  if (r == null || r <= 0) return t.scheme === "dark" ? "rgba(255,255,255,0.14)" : "rgba(90,78,100,0.16)";
  // Color de acento del tema elegido en Ajustes (antes amarillo fijo).
  if (r < 0.5) return withAlpha(t.colors.accent, 0.35);
  if (r < 1) return withAlpha(t.colors.accent, 0.65);
  return t.colors.accent;
}

function withAlpha(hex: string, a: number): string {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((ch) => ch + ch).join("") : h;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return hex;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.lg,
      borderWidth: 1,
      borderBottomWidth: 3,
      borderColor: t.colors.border,
      borderBottomColor: t.colors.cardLip,
      padding: t.spacing.lg,
      gap: 10,
    },
    kicker: { fontFamily: brandFonts.h700, fontSize: 12, letterSpacing: 0.5, color: t.colors.textFaint },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
    moreWrap: { alignSelf: "flex-end" },
    empty: { fontFamily: brandFonts.body600, fontSize: 14, color: t.colors.textFaint, textAlign: "center", marginTop: 24 },
    more: { fontFamily: brandFonts.h700, fontSize: 13, color: t.colors.accentText, textDecorationLine: "underline" },
    sheetTitle: { fontFamily: brandFonts.h800, fontSize: 20, color: t.colors.text, marginBottom: 12 },
    switch: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 14 },
    switchBtn: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surface2 },
    switchText: { fontFamily: brandFonts.h700, fontSize: 15, color: t.colors.text, minWidth: 150, textAlign: "center" },
    row: { marginBottom: 10, gap: 8, padding: 12, borderRadius: t.radius.md, backgroundColor: t.colors.surface2 },
    rowHead: { flexDirection: "row", alignItems: "center", gap: 8 },
    rowName: { flex: 1, fontFamily: brandFonts.h700, fontSize: 15, color: t.colors.text },
    rowTag: { fontFamily: brandFonts.body600, fontSize: 13, color: t.colors.textSoft },
    rowTotal: {
      fontFamily: brandFonts.h700,
      fontSize: 12,
      color: t.colors.textSoft,
      backgroundColor: t.colors.surface,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
      overflow: "hidden",
    },
  });
