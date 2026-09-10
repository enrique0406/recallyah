import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { dialogConfirm } from "../../shell/dialog";
import type { Completion, HabitTarget, HabitTargetType, Item, Tag, Weekday } from "@recallyah/schemas";
import { Minus, Plus } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { SegmentedTabs } from "../../components";
import { currentStreak } from "./streak";
import { bestStreak, consistency30d, heatmap } from "../../domain/metrics";
import { stripTags } from "./tags";
import { Heatmap } from "./Heatmap";
import { StatBox } from "./StatBox";
import { useToggleDay } from "./useToggleDay";
import { useItemMutations } from "../routines/mutations";
import { DayPicker } from "../routines/DayPicker";
import { TagPicker } from "../routines/TagPicker";

const TARGET_TYPES: HabitTargetType[] = ["daily", "days_per_week", "specific_days"];

type Span = "30" | "90";
const SPAN_KEYS: Span[] = ["30", "90"];

// Detalle de un hábito (Fase 2b): stats de constancia + heatmap corregible +
// acciones. Portado de HabitDetailContent del web, enfocado en el progreso
// (editar objetivo/tags se hace desde la rutina). `onClose` cierra la pantalla.
export function HabitDetail({
  item,
  completions,
  tags,
  onClose,
}: {
  item: Item;
  completions: Completion[];
  tags: Tag[];
  onClose: () => void;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const spanOptions = useMemo(
    () => SPAN_KEYS.map((key) => ({ key, label: tr(`habits.detalle.rango.${key}`) })),
    [tr],
  );
  const [span, setSpan] = useState<Span>("30");
  const toggleDay = useToggleDay();
  const { updateItem, archiveItem, setItemTags } = useItemMutations();

  const streak = currentStreak(item, completions);
  const best = bestStreak(item, completions);
  const consistency = consistency30d(item, completions);
  const cells = useMemo(
    () => heatmap(item, completions, span === "30" ? 30 : 90),
    [item, completions, span],
  );

  const name = stripTags(item.text) || item.text;

  // Edición de objetivo y etiquetas (Fase 2c): estado local que se aplica al
  // server en cada cambio (updateItem / setItemTags), como el detalle del web.
  const [targetType, setTargetType] = useState<HabitTargetType>(item.target?.type ?? "daily");
  const [perDay, setPerDay] = useState(item.target?.type === "daily" ? item.target.count ?? 1 : 1);
  const [perWeek, setPerWeek] = useState(
    item.target?.type === "days_per_week" ? item.target.count ?? 3 : 3,
  );
  const [targetDays, setTargetDays] = useState<Weekday[]>(
    item.target?.type === "specific_days" ? item.target.days ?? [] : [],
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(item.tags ?? []);
  const [durationMin, setDurationMin] = useState(item.repDurationMin ?? 0);
  // Resincroniza si el item cambia (p.ej. las tags llegan después del primer
  // render): el useState de arriba solo corre una vez, no alcanza.
  useEffect(() => {
    setSelectedTags(item.tags ?? []);
  }, [item.id, item.tags]);

  const applyTarget = (tt: HabitTargetType, pd: number, pw: number, td: Weekday[]) => {
    const target: HabitTarget =
      tt === "days_per_week"
        ? { type: "days_per_week", count: pw }
        : tt === "specific_days"
          ? { type: "specific_days", days: td }
          : { type: "daily", count: pd };
    updateItem(item.id, { target });
  };
  const chooseType = (tt: HabitTargetType) => {
    setTargetType(tt);
    applyTarget(tt, perDay, perWeek, targetDays);
  };
  const changeTags = (names: string[]) => {
    setSelectedTags(names);
    setItemTags(item.id, names);
  };

  const confirmUnfollow = async () => {
    const ok = await dialogConfirm({
      title: tr("habits.detalle.dejarDeSeguir"),
      message: tr("habits.detalle.dejarDeSeguirMensaje"),
      confirmText: tr("habits.detalle.dejarDeSeguir"),
    });
    if (!ok) return;
    updateItem(item.id, { isHabit: false });
    onClose();
  };

  const confirmArchive = async () => {
    const ok = await dialogConfirm({
      title: tr("habits.detalle.archivarTitulo"),
      message: tr("habits.detalle.archivarMensaje"),
      confirmText: tr("habits.detalle.archivar"),
    });
    if (!ok) return;
    archiveItem(item.id);
    onClose();
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title}>{name}</Text>
        <Text style={styles.sub}>
          🔥 {tr("habits.detalle.habito")} · {tr(`habits.detalle.objetivoTipo.${targetType}`)}
        </Text>
      </View>

      <View style={styles.statGrid}>
        <StatBox value={streak} suffix=" 🔥" label={tr("habits.detalle.rachaActual")} />
        <StatBox value={best} label={tr("habits.detalle.mejorRacha")} />
        <StatBox value={`${consistency}%`} label={tr("habits.detalle.consistencia30d")} />
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>{tr("habits.detalle.mapaCalor")}</Text>
        </View>
        <SegmentedTabs value={span} options={spanOptions} onChange={setSpan} />
        <View style={styles.heatWrap}>
          <Heatmap cells={cells} onToggle={(day) => toggleDay(item.id, day)} />
        </View>
        <Text style={styles.hint}>{tr("habits.detalle.hintCelda")}</Text>
      </View>

      {/* Objetivo (Fase 2c) */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{tr("habits.detalle.objetivo")}</Text>
        <View style={styles.chipRow}>
          {TARGET_TYPES.map((tt) => {
            const on = targetType === tt;
            return (
              <Pressable
                key={tt}
                style={[styles.chip, on && styles.chipOn]}
                onPress={() => chooseType(tt)}
              >
                <Text style={[styles.chipText, on && styles.chipTextOn]}>
                  {tr(`habits.detalle.objetivoTipo.${tt}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {targetType === "daily" ? (
          <View style={styles.perDayRow}>
            <Text style={styles.perDayLabel}>{tr("habits.detalle.vecesPorDia")}</Text>
            <View style={styles.stepper}>
              <Pressable
                style={styles.stepBtn}
                disabled={perDay <= 1}
                onPress={() => {
                  const n = Math.max(1, perDay - 1);
                  setPerDay(n);
                  applyTarget("daily", n, perWeek, targetDays);
                }}
              >
                <Minus size={16} color={t.colors.text} />
              </Pressable>
              <Text style={styles.stepValue}>{perDay}</Text>
              <Pressable
                style={styles.stepBtn}
                disabled={perDay >= 10}
                onPress={() => {
                  const n = Math.min(10, perDay + 1);
                  setPerDay(n);
                  applyTarget("daily", n, perWeek, targetDays);
                }}
              >
                <Plus size={16} color={t.colors.text} />
              </Pressable>
            </View>
          </View>
        ) : null}
        {targetType === "days_per_week" ? (
          <View style={[styles.chipRow, { marginTop: t.spacing.sm }]}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => {
              const on = perWeek === n;
              return (
                <Pressable
                  key={n}
                  style={[styles.chip, on && styles.chipOn]}
                  onPress={() => {
                    setPerWeek(n);
                    applyTarget("days_per_week", perDay, n, targetDays);
                  }}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{n}×</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {targetType === "specific_days" ? (
          <View style={{ marginTop: t.spacing.sm }}>
            <DayPicker
              value={targetDays}
              onChange={(d) => {
                setTargetDays(d);
                applyTarget("specific_days", perDay, perWeek, d);
              }}
            />
          </View>
        ) : null}
        <View style={[styles.chipRow, { marginTop: t.spacing.sm }]}>
          <Pressable
            style={[styles.chip, durationMin === 0 && styles.chipOn]}
            onPress={() => {
              setDurationMin(0);
              updateItem(item.id, { repDurationMin: null });
            }}
          >
            <Text style={[styles.chipText, durationMin === 0 && styles.chipTextOn]}>
              {tr("routines.crear.sinDuracion")}
            </Text>
          </Pressable>
          {[10, 15, 20, 30, 45, 60].map((n) => {
            const on = durationMin === n;
            return (
              <Pressable
                key={n}
                style={[styles.chip, on && styles.chipOn]}
                onPress={() => {
                  setDurationMin(n);
                  updateItem(item.id, { repDurationMin: n });
                }}
              >
                <Text style={[styles.chipText, on && styles.chipTextOn]}>
                  {tr("routines.crear.minutos", { count: n })}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Etiquetas (Fase 2c) */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{tr("habits.detalle.etiquetas")}</Text>
        <TagPicker available={tags} selected={selectedTags} onChange={changeTags} />
      </View>

      <View style={styles.actions}>
        <Pressable style={styles.action} onPress={confirmUnfollow}>
          <Text style={styles.actionText}>{tr("habits.detalle.dejarDeSeguirComoHabito")}</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={confirmArchive}>
          <Text style={[styles.actionText, styles.danger]}>{tr("habits.detalle.archivarPausar")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.spacing.xl },
    header: { gap: t.spacing.xs },
    title: {
      fontSize: t.fontSize.title,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      letterSpacing: t.letterSpacing.tight,
    },
    sub: { fontSize: t.fontSize.body, fontFamily: brandFonts.body, color: t.colors.textSoft },
    statGrid: { flexDirection: "row", gap: t.spacing.md },
    section: { gap: t.spacing.md },
    sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    sectionTitle: {
      fontSize: t.fontSize.card,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
    },
    heatWrap: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      padding: t.spacing.lg,
      ...t.shadow.card,
    },
    hint: { fontSize: t.fontSize.small, color: t.colors.textFaint },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm },
    chip: {
      paddingVertical: 9,
      paddingHorizontal: 14,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surface2,
    },
    chipOn: { backgroundColor: t.colors.controlOn },
    chipText: { fontSize: t.fontSize.body, fontFamily: brandFonts.body600, color: t.colors.textSoft },
    chipTextOn: { color: t.colors.controlOnInk },
    perDayRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: t.spacing.xs,
    },
    perDayLabel: { fontSize: t.fontSize.bodyLg, fontFamily: brandFonts.body600, color: t.colors.textSoft },
    stepper: { flexDirection: "row", alignItems: "center", gap: t.spacing.md },
    stepBtn: {
      width: 34,
      height: 34,
      borderRadius: t.radius.sm,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    stepValue: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      minWidth: 20,
      textAlign: "center",
    },
    actions: { gap: t.spacing.sm },
    action: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      paddingVertical: 14,
      paddingHorizontal: t.spacing.lg,
      alignItems: "center",
    },
    actionText: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
    },
    danger: { color: t.colors.dangerText },
  });
