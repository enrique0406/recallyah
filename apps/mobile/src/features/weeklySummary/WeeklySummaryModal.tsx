import { useEffect, useMemo, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import Svg, { Circle, Line, Path, Polyline } from "react-native-svg";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Calendar, Repeat, Target, Trophy, X } from "lucide-react-native";
import { FlameIcon } from "../../components/FlameIcon";
import * as SecureStore from "expo-secure-store";
import type { Item } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { Button } from "../../components/Button";
import { SegmentedTabs } from "../../components/SegmentedTabs";
import { ProgressRing } from "../habits/ProgressRing";
import { SNAPSHOT_KEY, fetchSnapshot } from "../habits/api";
import { dayKeyToDate, intlLocale, weekdayLong } from "../../domain/dates";
import {
  buildCompletionIndex,
  summarizeComparison,
  summarizeHabitos,
  summarizeRutinas,
  type DayLevel,
} from "./metrics";
import { useWeeklySummary, WEEKLY_SUMMARY_SEEN_KEY } from "./weeklySummaryStore";

type Tab = "rutinas" | "habitos" | "mejora";

const NO_ITEMS: Item[] = [];

// Mismos geckos motivacionales que ProgressCard, elegidos acá por TENDENCIA
// semanal (sube/baja/igual) en vez de por % de hoy — es otra escala, así que
// no vale la pena compartir la función, solo los assets.
const LAGARTOS: Record<number, ImageSourcePropType> = {
  2: require("../../../assets/motivational/lagarto2.png"),
  3: require("../../../assets/motivational/lagarto3.png"),
  5: require("../../../assets/motivational/lagarto5.png"),
};
function moodGecko(pct: number | null): ImageSourcePropType {
  if (pct === null || pct === 0) return LAGARTOS[3];
  return pct > 0 ? LAGARTOS[5] : LAGARTOS[2];
}

// Modal de resumen semanal: switch de 3 vistas (Rutinas/Hábitos/Mejora) sobre
// la última semana CERRADA. Se abre desde WeeklySummaryTrigger (automático, el
// lunes) y marca "visto" al cerrarse, sea con la X, el botón, o el backdrop —
// mismo criterio que WidgetTutorialModal: cerrar-de-cualquier-forma == visto.
export function WeeklySummaryModal() {
  const { open, weekStart, hide } = useWeeklySummary();

  const close = () => {
    hide();
    if (weekStart) {
      void SecureStore.setItemAsync(WEEKLY_SUMMARY_SEEN_KEY, weekStart).catch(() => {});
    }
  };

  if (!weekStart) return null;

  return (
    <Modal transparent visible={open} statusBarTranslucent animationType="fade" onRequestClose={close}>
      <Body weekStartKey={weekStart} onClose={close} />
    </Modal>
  );
}

function Body({ weekStartKey, onClose }: { weekStartKey: string; onClose: () => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [tab, setTab] = useState<Tab>("rutinas");

  // El Modal nativo ya hace el fade de entrada/salida (animationType="fade");
  // acá solo se anima la CARD con el mismo resorte corto y firme que AppDialog,
  // para que se sienta consistente con el resto de los diálogos de la app.
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withSpring(1, { damping: 26, stiffness: 320, mass: 0.7 });
  }, [progress]);
  const cardStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.92 + progress.value * 0.08 }, { translateY: (1 - progress.value) * 14 }],
  }));

  const weekStart = useMemo(() => dayKeyToDate(weekStartKey), [weekStartKey]);
  const dateRange = useMemo(() => formatWeekRange(weekStart), [weekStart]);

  const { data } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const items = data?.items ?? NO_ITEMS;
  // Mismo universo que la pantalla de Rutinas: todos los activos SIN fecha fija
  // (los eventos de calendario viven en su propio tab, no acá).
  const activeItems = useMemo(() => items.filter((it) => !it.archived && !it.date), [items]);
  const habitItems = useMemo(() => activeItems.filter((it) => it.isHabit), [activeItems]);
  const index = useMemo(() => buildCompletionIndex(data?.completions ?? []), [data?.completions]);

  const rutinas = useMemo(
    () => summarizeRutinas(activeItems, index, weekStart),
    [activeItems, index, weekStart],
  );
  const habitos = useMemo(
    () => summarizeHabitos(habitItems, index, weekStart),
    [habitItems, index, weekStart],
  );
  const comparacion = useMemo(
    () => summarizeComparison(activeItems, index, weekStart),
    [activeItems, index, weekStart],
  );

  return (
    <View style={styles.root}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel={tr("common.cerrar")}
      />

      <Animated.View style={[styles.card, cardStyle]} accessibilityViewIsModal>
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>{tr("weeklySummary.eyebrow")}</Text>
            <Text style={styles.dateRange}>{dateRange}</Text>
          </View>
          <Pressable
            style={styles.xbtn}
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={tr("common.cerrar")}
          >
            <X size={14} color={t.colors.textSoft} />
          </Pressable>
        </View>

        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { key: "rutinas", label: tr("tabs.tabbar.rutinas") },
            { key: "habitos", label: tr("tabs.tabbar.habitos") },
            { key: "mejora", label: tr("weeklySummary.mejora.tab") },
          ]}
        />

        <View style={styles.panelStage}>
          {tab === "rutinas" ? (
            <RutinasPanel t={t} styles={styles} summary={rutinas} />
          ) : tab === "habitos" ? (
            <HabitosPanel t={t} styles={styles} summary={habitos} />
          ) : (
            <MejoraPanel t={t} styles={styles} comparacion={comparacion} />
          )}
        </View>

        <Button title={tr("weeklySummary.cta")} onPress={onClose} />
      </Animated.View>
    </View>
  );
}

function RutinasPanel({
  t,
  styles,
  summary,
}: {
  t: Theme;
  styles: ReturnType<typeof makeStyles>;
  summary: ReturnType<typeof summarizeRutinas>;
}) {
  const { t: tr } = useTranslation();
  const pct = Math.round(summary.ratio * 100);

  return (
    <View>
      <View style={styles.hero}>
        <ProgressRing ratio={summary.ratio} label={`${pct}%`} size={76} stroke={8} />
        <View style={styles.heroText}>
          <Text style={styles.heroBig}>
            {tr("tabs.progreso.deTotal", { done: summary.done, total: summary.total })}
          </Text>
          <Text style={styles.heroSub}>{tr("weeklySummary.rutinas.subtitulo")}</Text>
        </View>
        <View style={[styles.heroBadge, { backgroundColor: t.colors.accentSoft }]}>
          <Repeat size={22} color={t.colors.accentText} />
        </View>
      </View>

      <View style={styles.divider} />
      <WeekHeatmapRow t={t} styles={styles} heat={summary.heat} />
      <View style={styles.divider} />

      {summary.rachaMasLarga > 0 ? (
        <View style={styles.metaRow}>
          <FlameIcon size={15} />
          <Text style={styles.metaText}>
            {tr("weeklySummary.rutinas.racha")}{" "}
            <Text style={styles.metaStrong}>
              {tr("tabs.habitRow.dias", { count: summary.rachaMasLarga })}
            </Text>
          </Text>
        </View>
      ) : null}
      {summary.diaMasProductivo ? (
        <View style={styles.metaRow}>
          <Calendar size={15} color={t.colors.textSoft} />
          <Text style={styles.metaText}>
            {tr("weeklySummary.rutinas.diaProductivo")}{" "}
            <Text style={styles.metaStrong}>{weekdayLong(summary.diaMasProductivo.weekday)}</Text>
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function HabitosPanel({
  t,
  styles,
  summary,
}: {
  t: Theme;
  styles: ReturnType<typeof makeStyles>;
  summary: ReturnType<typeof summarizeHabitos>;
}) {
  const { t: tr } = useTranslation();
  const pct = Math.round(summary.ratio * 100);

  return (
    <View>
      <View style={styles.hero}>
        <ProgressRing ratio={summary.ratio} label={`${pct}%`} size={76} stroke={8} />
        <View style={styles.heroText}>
          <Text style={styles.heroBig}>
            {tr("tabs.progreso.deTotal", { done: summary.done, total: summary.total })}
          </Text>
          <Text style={styles.heroSub}>{tr("weeklySummary.habitos.subtitulo")}</Text>
        </View>
      </View>

      <View style={styles.divider} />
      <WeekHeatmapRow t={t} styles={styles} heat={summary.heat} />
      <View style={styles.divider} />

      {summary.mejorRacha ? (
        <View style={styles.metaRow}>
          <Trophy size={15} color={t.colors.streak} />
          <Text style={styles.metaText} numberOfLines={1}>
            {tr("weeklySummary.habitos.mejorRacha")}{" "}
            <Text style={styles.metaStrong}>
              {summary.mejorRacha.item.text} ({summary.mejorRacha.done}/{summary.mejorRacha.total})
            </Text>
          </Text>
        </View>
      ) : null}
      {summary.costoMas ? (
        <View style={styles.metaRow}>
          <Target size={15} color={t.colors.textSoft} />
          <Text style={styles.metaText} numberOfLines={1}>
            {tr("weeklySummary.habitos.costoMas")}{" "}
            <Text style={styles.metaStrong}>
              {summary.costoMas.item.text} ({summary.costoMas.done}/{summary.costoMas.total})
            </Text>
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function MejoraPanel({
  t,
  styles,
  comparacion,
}: {
  t: Theme;
  styles: ReturnType<typeof makeStyles>;
  comparacion: ReturnType<typeof summarizeComparison>;
}) {
  const { t: tr } = useTranslation();
  const { width } = useWindowDimensions();
  const geckoSize = Math.round(Math.min(56, Math.max(44, width * 0.13)));
  const pct = comparacion.pctDelta;

  const { mensaje, subtitulo } =
    pct === null
      ? { mensaje: tr("weeklySummary.mejora.mensajePrimera"), subtitulo: tr("weeklySummary.mejora.primeraSubtitulo") }
      : pct > 0
        ? {
            mensaje: tr("weeklySummary.mejora.mensajeSube"),
            subtitulo: tr("weeklySummary.mejora.subeSubtitulo", { pct }),
          }
        : pct < 0
          ? {
              mensaje: tr("weeklySummary.mejora.mensajeBaja"),
              subtitulo: tr("weeklySummary.mejora.bajaSubtitulo", { pct: Math.abs(pct) }),
            }
          : { mensaje: tr("weeklySummary.mejora.mensajeIgual"), subtitulo: tr("weeklySummary.mejora.igualSubtitulo") };

  return (
    <View>
      <View style={styles.mejoraHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.mejoraMsg}>{mensaje}</Text>
          <Text style={styles.mejoraSub}>{subtitulo}</Text>
        </View>
        <Image
          source={moodGecko(pct)}
          style={{ width: geckoSize, height: geckoSize }}
          resizeMode="contain"
        />
      </View>

      <View style={styles.chartCard}>
        <View style={styles.chartTop}>
          <Text style={styles.chartTitle}>{tr("weeklySummary.chart.titulo")}</Text>
          {pct !== null ? (
            <View style={styles.pill}>
              <Text style={styles.pillText}>
                {tr("weeklySummary.chart.vsSemanaPasada", { pct: pct > 0 ? `+${pct}` : pct })}
              </Text>
            </View>
          ) : null}
        </View>

        <ComparisonChart t={t} thisWeek={comparacion.thisWeek} lastWeek={comparacion.lastWeek} />

        <View style={styles.chartDays}>
          {comparacion.thisWeek.map((_, i) => (
            <Text key={i} style={styles.chartDayLabel}>
              {WEEK_LETTERS[i]}
            </Text>
          ))}
        </View>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendSwatch, { backgroundColor: t.colors.accentText }]} />
            <Text style={styles.legendText}>{tr("weeklySummary.chart.leyendaEsta")}</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendSwatchDashed, { borderColor: t.colors.textFaint }]} />
            <Text style={styles.legendText}>{tr("weeklySummary.chart.leyendaPasada")}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

// L M M J V S D: mismo orden lunes→domingo que el resto de la app
// (WEEKDAY_ORDER), pero como iniciales sueltas no hace falta i18n aparte —
// coincide en los 5 idiomas soportados.
const WEEK_LETTERS = ["L", "M", "M", "J", "V", "S", "D"];

function WeekHeatmapRow({
  t,
  styles,
  heat,
}: {
  t: Theme;
  styles: ReturnType<typeof makeStyles>;
  heat: DayLevel[];
}) {
  return (
    <View style={styles.heatmap}>
      {heat.map((d, i) => (
        <View key={d.day} style={styles.heatCol}>
          <View style={[styles.heatCell, { backgroundColor: t.heat[d.level] }]} />
          <Text style={styles.heatDay}>{WEEK_LETTERS[i]}</Text>
        </View>
      ))}
    </View>
  );
}

const CHART_W = 264;
const CHART_H = 84;
const CHART_LEFT = 4;
const CHART_RIGHT = 260;
const CHART_TOP = 6;
const CHART_BASE = 78;

function chartPoints(series: number[]): { x: number; y: number }[] {
  const n = series.length;
  const step = (CHART_RIGHT - CHART_LEFT) / (n - 1);
  return series.map((ratio, i) => ({
    x: CHART_LEFT + step * i,
    y: CHART_BASE - Math.max(0, Math.min(1, ratio)) * (CHART_BASE - CHART_TOP),
  }));
}

function ComparisonChart({ t, thisWeek, lastWeek }: { t: Theme; thisWeek: number[]; lastWeek: number[] }) {
  const curPts = chartPoints(thisWeek);
  const prevPts = chartPoints(lastWeek);
  const curPolyline = curPts.map((p) => `${p.x},${p.y}`).join(" ");
  const prevPolyline = prevPts.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPath =
    `M${curPts.map((p) => `${p.x},${p.y}`).join(" ")} ` +
    `L${CHART_RIGHT},${CHART_BASE} L${CHART_LEFT},${CHART_BASE} Z`;
  const last = curPts[curPts.length - 1];

  return (
    <Svg width="100%" height={CHART_H} viewBox={`0 0 ${CHART_W} ${CHART_H}`} style={{ marginTop: 6 }}>
      <Line x1={CHART_LEFT} y1={40} x2={CHART_RIGHT} y2={40} stroke={t.colors.border} strokeWidth={1} strokeDasharray="3 3" />
      <Line x1={CHART_LEFT} y1={CHART_BASE} x2={CHART_RIGHT} y2={CHART_BASE} stroke={t.colors.border} strokeWidth={1} />
      <Path d={areaPath} fill={t.colors.accentSoft} stroke="none" />
      <Polyline
        points={prevPolyline}
        fill="none"
        stroke={t.colors.textFaint}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="4 4"
      />
      <Polyline
        points={curPolyline}
        fill="none"
        stroke={t.colors.accentText}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {last ? (
        <>
          <Circle cx={last.x} cy={last.y} r={4} fill={t.colors.surfaceModal} />
          <Circle cx={last.x} cy={last.y} r={3.5} fill={t.colors.accentText} />
        </>
      ) : null}
    </Svg>
  );
}

// "10 – 16 de agosto" (o "28 de jul. – 3 de ago." si cruza de mes): dos fechas
// largas separadas por en-dash. Se arma a mano porque Intl no tiene un
// formateador de RANGOS corto y estable entre iOS/Android/Hermes.
function formatWeekRange(weekStart: Date): string {
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  const locale = intlLocale();
  const sameMonth = weekStart.getMonth() === weekEnd.getMonth();
  const startFmt: Intl.DateTimeFormatOptions = sameMonth
    ? { day: "numeric" }
    : { day: "numeric", month: "short" };
  const endFmt: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" };
  return `${weekStart.toLocaleDateString(locale, startFmt)} – ${weekEnd.toLocaleDateString(locale, endFmt)}`;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, alignItems: "center", justifyContent: "center", padding: t.spacing.xxl },
    backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#000", opacity: 0.5 },
    card: {
      width: "100%",
      maxWidth: 420,
      backgroundColor: t.colors.surfaceModal,
      borderRadius: t.radius.lg,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.cardLip,
      paddingHorizontal: t.spacing.lg,
      paddingTop: t.spacing.lg,
      paddingBottom: t.spacing.md,
      ...t.shadow.pop,
    },

    head: { flexDirection: "row", alignItems: "flex-start", gap: t.spacing.sm },
    eyebrow: {
      fontFamily: brandFonts.h700,
      fontSize: 11,
      letterSpacing: t.letterSpacing.eyebrow,
      textTransform: "uppercase",
      color: t.colors.textSoft,
    },
    dateRange: {
      fontFamily: brandFonts.h800,
      fontSize: 17,
      color: t.colors.text,
      letterSpacing: t.letterSpacing.tight,
      marginTop: 2,
    },
    xbtn: {
      width: 28,
      height: 28,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },

    panelStage: { marginTop: t.spacing.md, minHeight: 250 },

    hero: { flexDirection: "row", alignItems: "center", gap: t.spacing.md },
    heroText: { flex: 1, minWidth: 0 },
    heroBig: {
      fontFamily: brandFonts.h800,
      fontSize: 24,
      color: t.colors.text,
      lineHeight: 28,
    },
    heroSub: {
      fontFamily: brandFonts.body600,
      fontSize: 13,
      color: t.colors.textSoft,
      marginTop: 1,
    },
    heroBadge: {
      width: 44,
      height: 44,
      borderRadius: t.radius.full,
      alignItems: "center",
      justifyContent: "center",
    },

    divider: { height: 1, backgroundColor: t.colors.border, marginVertical: t.spacing.md },

    metaRow: { flexDirection: "row", alignItems: "center", gap: t.spacing.sm, marginTop: 7 },
    metaText: { flex: 1, fontFamily: brandFonts.body600, fontSize: 13, color: t.colors.textSoft },
    metaStrong: { fontFamily: brandFonts.h700, color: t.colors.text },

    heatmap: { flexDirection: "row", gap: 6 },
    heatCol: { flex: 1, alignItems: "center", gap: 5 },
    heatCell: { width: "100%", aspectRatio: 1, borderRadius: t.radius.sm },
    heatDay: { fontFamily: brandFonts.body600, fontSize: 10, color: t.colors.textFaint },

    mejoraHead: { flexDirection: "row", alignItems: "flex-start", gap: t.spacing.sm },
    mejoraMsg: {
      fontFamily: brandFonts.h800,
      fontSize: 16,
      color: t.colors.text,
      letterSpacing: t.letterSpacing.tight,
    },
    mejoraSub: {
      fontFamily: brandFonts.body,
      fontSize: 12.5,
      color: t.colors.textSoft,
      marginTop: 2,
    },

    chartCard: { marginTop: t.spacing.md },
    chartTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: t.spacing.sm },
    chartTitle: {
      fontFamily: brandFonts.h700,
      fontSize: 11,
      letterSpacing: t.letterSpacing.eyebrow,
      textTransform: "uppercase",
      color: t.colors.textSoft,
    },
    chartDays: { flexDirection: "row", marginTop: 2 },
    chartDayLabel: { flex: 1, textAlign: "center", fontFamily: brandFonts.body600, fontSize: 10, color: t.colors.textFaint },

    legendRow: { flexDirection: "row", gap: 16, marginTop: 9 },
    legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
    legendSwatch: { width: 14, height: 2.5, borderRadius: 2 },
    legendSwatchDashed: { width: 14, height: 0, borderTopWidth: 2, borderStyle: "dashed" },
    legendText: { fontFamily: brandFonts.body600, fontSize: 11, color: t.colors.textSoft },

    pill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.doneSoft,
    },
    pillText: { fontFamily: brandFonts.h700, fontSize: 11.5, color: t.colors.doneText },
  });
