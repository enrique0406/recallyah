import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { GeckoType } from "@recallyah/schemas";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useTheme, type Theme } from "../src/theme/useTheme";
import { tic } from "../src/lib/sound";
import { brandFonts } from "../src/theme/fonts";
import { FlameIcon } from "../src/components/FlameIcon";
import { SNAPSHOT_KEY, fetchSnapshot } from "../src/features/habits/api";
import { todayKey } from "../src/features/habits/dates";
import { useConnStreak } from "../src/features/habits/useConnStreak";
import { bestConnectionStreak, geckoName, streakDays } from "../src/domain/pet";
import { intlLocale } from "../src/domain/dates";
import { MY_SUMMARY_KEY, fetchMySummary } from "../src/features/friends/MySummary";
import { thisAndLastWeek } from "../src/features/streak/stats";
import { FriendsTab } from "../src/features/friends/FriendsTab";

// Pantalla de la racha (spec Parte 6.1–6.2 + decisiones de Oscar del 15 oct). Se
// abre al tocar la llama de Rutinas y REEMPLAZA al resumen semanal. Sin horas
// acumuladas (Oscar las quitó). Abajo, dos pestañas: insignias y amigos.

const NO_DAYS: string[] = [];

export default function RachaScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const router = useRouter();
  const styles = useMemo(() => makeStyles(t), [t]);
  const today = todayKey();
  const { data } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const streak = useConnStreak(today);
  const appDays = data?.appDays ?? NO_DAYS;
  const saves = data?.streakSaves ?? NO_DAYS;
  const all = useMemo(() => streakDays(appDays, saves), [appDays, saves]);
  const best = useMemo(() => bestConnectionStreak(all), [all]);
  const { actual, pasada } = useMemo(() => thisAndLastWeek(data, today), [data, today]);
  // Oscar (16 oct): dos columnas arriba — Racha y Amigos. Sin insignias acá.
  const [tab, setTab] = useState<"racha" | "amigos">("racha");
  const { data: yo } = useQuery({ queryKey: MY_SUMMARY_KEY, queryFn: fetchMySummary });
  const gActual = yo?.geckos[yo.geckos.length - 1];

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={tr("common.volver")}>
          <ChevronLeft size={26} color={t.colors.text} />
        </Pressable>
        <Text style={styles.barTitle}>{tr("racha.titulo")}</Text>
        <View style={{ width: 26 }} />
      </View>
      <View style={[styles.tabs, { marginHorizontal: 16, marginTop: 0 }]}>
        {(["racha", "amigos"] as const).map((k) => (
          <Pressable key={k} onPress={() => { tic(); setTab(k); }} style={[styles.tab, tab === k && styles.tabOn]} accessibilityRole="tab">
            <Text style={[styles.tabTxt, tab === k && styles.tabTxtOn]}>{k === "racha" ? tr("racha.titulo") : tr("racha.amigos")}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {tab === "amigos" ? (
          <FriendsTab />
        ) : (
          <>
            {/* Días de racha */}
            <View style={styles.hero}>
              <FlameIcon size={44} />
              <Text style={styles.heroN}>{streak}</Text>
              <Text style={styles.heroLbl}>{tr("racha.diasRacha", { count: streak })}</Text>
              <Text style={styles.best}>{tr("racha.mejor", { n: best })}</Text>
            </View>

            {/* 4 cuadros (Oscar): liga, racha, XP y personajes desbloqueados */}
            <View style={styles.row}>
              <View style={styles.card}>
                <Text style={styles.cardN} numberOfLines={1} adjustsFontSizeToFit>{yo?.liga ?? tr("amigos.sinLiga")}</Text>
                <Text style={styles.cardLbl}>{tr("amigos.liga")}</Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.cardN}>{streak}</Text>
                <Text style={styles.cardLbl}>{tr("amigos.racha")}</Text>
              </View>
            </View>
            <View style={styles.row}>
              <View style={styles.card}>
                <Text style={styles.cardN}>{data?.pet?.puntos ?? 0}</Text>
                <Text style={styles.cardLbl}>{tr("amigos.xp")}</Text>
                <Text style={styles.xpWeek}>{tr("racha.xpSemana", { n: actual.xp })}</Text>
              </View>
              {/* Oscar (16 oct): solo el gecko y su fase, sin la palabra "personaje". */}
              <View style={styles.card}>
                <Text style={styles.cardN} numberOfLines={1} adjustsFontSizeToFit>
                  {gActual ? geckoName(gActual.tipo as GeckoType) : "—"}
                </Text>
                <Text style={styles.cardLbl}>{gActual ? tr("amigos.fase", { n: gActual.fase }) : tr("amigos.personajes")}</Text>
              </View>
            </View>

            {/* Calendario del mes: naranja = entró; azul = salvado */}
            <MonthCalendar opened={appDays} saved={saves} today={today} styles={styles} />

            {/* Avances de la semana */}
            <Text style={styles.section}>{tr("racha.avances")}</Text>
            <View style={styles.row}>
              <View style={styles.card}>
                <Text style={styles.cardN}>{actual.rutinas}</Text>
                <Text style={styles.cardLbl}>{tr("racha.rutinasHechas")}</Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.cardN}>{actual.habitos}</Text>
                <Text style={styles.cardLbl}>{tr("racha.habitosGanados")}</Text>
              </View>
            </View>

            {/* Mejora contra la semana pasada */}
            <Text style={styles.section}>{tr("racha.mejora")}</Text>
            <WeekBars actual={actual.porDia} pasada={pasada.porDia} styles={styles} t={t} />
            <View style={styles.legend}>
              <View style={[styles.dot, { backgroundColor: t.colors.streak }]} />
              <Text style={styles.legendTxt}>{tr("racha.estaSemana")}</Text>
              <View style={[styles.dot, { backgroundColor: t.colors.surface2 }]} />
              <Text style={styles.legendTxt}>{tr("racha.semanaPasada")}</Text>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function MonthCalendar({
  opened,
  saved,
  today,
  styles,
}: {
  opened: string[];
  saved: string[];
  today: string;
  styles: Styles;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const [offset, setOffset] = useState(0);
  const base = new Date(`${today}T12:00:00`);
  const first = new Date(base.getFullYear(), base.getMonth() + offset, 1, 12);
  const daysIn = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // lunes primero
  const openSet = new Set(opened);
  const saveSet = new Set(saved);
  const loc = intlLocale();
  const title = new Intl.DateTimeFormat(loc, { month: "long", year: "numeric" }).format(first);
  const wd = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(loc, { weekday: "narrow" }).format(new Date(2026, 9, 12 + i)),
  );
  const pad = (n: number) => String(n).padStart(2, "0");
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysIn }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  return (
    <View style={styles.calendar}>
      <View style={styles.calHead}>
        <Pressable onPress={() => setOffset((o) => o - 1)} hitSlop={10} accessibilityLabel={tr("racha.mesAnterior")}>
          <ChevronLeft size={22} color={t.colors.text} />
        </Pressable>
        <Text style={styles.calTitle}>{title}</Text>
        <Pressable
          onPress={() => setOffset((o) => Math.min(0, o + 1))}
          hitSlop={10}
          disabled={offset === 0}
          accessibilityLabel={tr("racha.mesSiguiente")}
        >
          <ChevronRight size={22} color={offset === 0 ? t.colors.textFaint : t.colors.text} />
        </Pressable>
      </View>
      <View style={styles.calGrid}>
        {wd.map((w, i) => (
          <Text key={`w${i}`} style={styles.calWd}>
            {w}
          </Text>
        ))}
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={styles.calCell} />;
          const key = `${first.getFullYear()}-${pad(first.getMonth() + 1)}-${pad(d)}`;
          const fire = openSet.has(key);
          const shield = !fire && saveSet.has(key);
          return (
            <View key={i} style={styles.calCell}>
              <View
                style={[
                  styles.calDay,
                  fire && { backgroundColor: t.colors.streak },
                  shield && { backgroundColor: "#CFE7FB" },
                  key === today && styles.calToday,
                ]}
              >
                <Text style={[styles.calNum, fire && { color: "#fff" }, shield && { color: "#2B8FE0" }]}>{d}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function WeekBars({ actual, pasada, styles, t }: { actual: number[]; pasada: number[]; styles: Styles; t: Theme }) {
  const max = Math.max(1, ...actual, ...pasada);
  const wd = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(intlLocale(), { weekday: "narrow" }).format(new Date(2026, 9, 12 + i)),
  );
  return (
    <View style={styles.bars}>
      {actual.map((a, i) => (
        <View key={i} style={styles.barCol}>
          <View style={styles.barPair}>
            <View style={[styles.barFill, { height: `${(pasada[i] / max) * 100}%`, backgroundColor: t.colors.surface2 }]} />
            <View style={[styles.barFill, { height: `${(a / max) * 100}%`, backgroundColor: t.colors.streak }]} />
          </View>
          <Text style={styles.barLbl}>{wd[i]}</Text>
        </View>
      ))}
    </View>
  );
}

type Styles = ReturnType<typeof makeStyles>;
const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 8 },
    barTitle: { fontFamily: brandFonts.h800, fontSize: 20, color: t.colors.text },
    body: { paddingHorizontal: 16, paddingBottom: 48, gap: 10 },
    hero: { alignItems: "center", paddingVertical: 2 },
    heroN: { fontFamily: brandFonts.h800, fontSize: 44, color: t.colors.text, lineHeight: 50 },
    heroLbl: { fontFamily: brandFonts.h700, fontSize: 14, color: t.colors.text },
    best: { fontFamily: brandFonts.body500, fontSize: 13, color: t.colors.textFaint, marginTop: 4 },
    row: { flexDirection: "row", gap: 8 },
    card: {
      flex: 1,
      backgroundColor: t.colors.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      paddingVertical: 8,
      paddingHorizontal: 10,
      alignItems: "center",
      gap: 0,
    },
    cardN: { fontFamily: brandFonts.h800, fontSize: 18, color: t.colors.text },
    cardLbl: { fontFamily: brandFonts.body600, fontSize: 11, color: t.colors.textFaint, textAlign: "center" },
    section: { fontFamily: brandFonts.h800, fontSize: 17, color: t.colors.text, marginTop: 6 },
    calendar: { backgroundColor: t.colors.surface, borderRadius: 18, borderWidth: 1, borderColor: t.colors.border, padding: 12, gap: 8 },
    calHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    calTitle: { fontFamily: brandFonts.h800, fontSize: 16, color: t.colors.text, textTransform: "capitalize" },
    calGrid: { flexDirection: "row", flexWrap: "wrap" },
    calWd: { width: `${100 / 7}%`, textAlign: "center", fontFamily: brandFonts.h700, fontSize: 12, color: t.colors.textFaint, paddingBottom: 4 },
    calCell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: "center", justifyContent: "center" },
    calDay: { width: "82%", aspectRatio: 1, borderRadius: 999, alignItems: "center", justifyContent: "center" },
    calToday: { borderWidth: 2, borderColor: t.colors.text },
    calNum: { fontFamily: brandFonts.body700, fontSize: 13, color: t.colors.text },
    bars: { flexDirection: "row", height: 100, gap: 6, backgroundColor: t.colors.surface, borderRadius: 18, borderWidth: 1, borderColor: t.colors.border, padding: 12 },
    barCol: { flex: 1, alignItems: "center", gap: 4 },
    barPair: { flex: 1, width: "100%", flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 2 },
    barFill: { width: "40%", borderRadius: 4, minHeight: 2 },
    barLbl: { fontFamily: brandFonts.h700, fontSize: 11, color: t.colors.textFaint },
    legend: { flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "center" },
    dot: { width: 10, height: 10, borderRadius: 5 },
    legendTxt: { fontFamily: brandFonts.body500, fontSize: 12, color: t.colors.textFaint, marginRight: 8 },
    xpCard: { flex: 0, marginTop: 4 },
    xpN: { fontFamily: brandFonts.h800, fontSize: 32, color: t.colors.text },
    xpWeek: { fontFamily: brandFonts.body700, fontSize: 13, color: "#2F8F5B" },
    tabs: { flexDirection: "row", borderBottomWidth: 3, borderBottomColor: t.colors.border, marginTop: 8 },
    tab: { flex: 1, alignItems: "center", paddingVertical: 10, marginBottom: -3, borderBottomWidth: 4, borderBottomColor: "transparent", borderRadius: 2 },
    tabOn: { borderBottomColor: t.colors.accent },
    tabTxt: { fontFamily: brandFonts.h800, fontSize: 14, letterSpacing: 1, textTransform: "uppercase", color: t.colors.textSoft },
    tabTxtOn: { color: t.colors.accent },
    badges: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-around", rowGap: 14 },
    badge: { width: "45%", alignItems: "center", gap: 6 },
    badgeLbl: { fontFamily: brandFonts.h700, fontSize: 13, color: t.colors.text, textAlign: "center" },
  });
