import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Check, ChevronLeft, Clock, Info, Lock, Minus, Plus, Trash2 } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import type { DataSnapshot, RoutineStep } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { useRoutines } from "../../src/features/routines/useRoutines";
import { useItemMutations } from "../../src/features/routines/mutations";
import { FREE_STEPS_PER_ROUTINE, allStepsDone, useStepMutations } from "../../src/features/routines/steps";
import { useSetCount } from "../../src/features/habits/useSetCount";
import { timesPerDayOf } from "../../src/domain/lens";
import { fmtSeconds, stepSummary } from "../../src/features/routines/stepFormat";
import { StepHabitSheet } from "../../src/features/routines/StepHabitSheet";
import { ExerciseMediaSheet } from "../../src/features/routines/ExerciseMediaSheet";
import { hasExerciseMedia } from "../../src/features/routines/mediaLinks";
import { usePlan } from "../../src/features/config/pro";
import { dayKeyToDate, formatDayLine, timeRange, todayKey } from "../../src/domain/dates";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchSnapshot, SNAPSHOT_KEY } from "../../src/features/habits/api";
import { showMiniToast } from "../../src/shell/MiniToast";
import { SwipeRow } from "../../src/shell/SwipeRow";
import { playCheck, playRemove } from "../../src/lib/sound";

// Pantalla de una RUTINA (Oscar, spec 2.2): sus mini hábitos como los ejercicios de
// una rutina de gimnasio. Se marcan serie por serie; "Editar" cambia todo de
// forma simple. Gemela de frontend RoutineDetailScreen.
export default function RoutineScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; dia?: string; editar?: string; agregar?: string }>();
  const id = params.id;
  const today = todayKey();
  const day = params.dia ?? today;
  const future = day > today;
  const { active } = useRoutines();
  const { data: snap } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const { isPro } = usePlan();
  const { addStep, setStepCount } = useStepMutations(isPro);
  const qc = useQueryClient();
  const setCount = useSetCount();
  const { updateItem } = useItemMutations();
  const [editing, setEditing] = useState(params.editar === "1");
  // Recién creada (Oscar): se abre con el formulario de hábito listo.
  const [sheetOpen, setSheetOpen] = useState(params.agregar === "1");

  const item = active.find((it) => it.id === id);
  const steps = (snap?.steps ?? []).filter((s) => s.itemId === id).sort((a, b) => a.order - b.order);
  const countOf = (sid: string) => (snap?.stepCompletions ?? []).find((c) => c.stepId === sid && c.day === day)?.count ?? 0;
  const doneSteps = steps.filter((s) => countOf(s.id) >= s.sets).length;
  const pct = steps.length ? Math.round((doneSteps / steps.length) * 100) : 0;
  // Rutina de un gimnasio: la persona la ve y la marca; solo el gimnasio la cambia.
  const fromGym = !!item?.fromGym;
  const canAdd = !fromGym && (isPro || steps.length < FREE_STEPS_PER_ROUTINE);

  const back = (
    <View style={styles.bar}>
      <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={tr("common.volver")} style={styles.backBtn}>
        <ChevronLeft size={26} color={t.colors.text} />
      </Pressable>
    </View>
  );

  if (!item) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        {back}
        <Text style={styles.empty}>{tr("rutina.noExiste")}</Text>
      </SafeAreaView>
    );
  }


  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {back}
      <KeyboardAwareScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {editing && !fromGym ? (
          <TextInput
            style={styles.titleInput}
            defaultValue={item.text}
            accessibilityLabel={tr("rutina.nombreA11y")}
            onEndEditing={(e) => {
              const v = e.nativeEvent.text.trim();
              if (v && v !== item.text) void updateItem(item.id, { text: v });
            }}
          />
        ) : (
          <Text style={styles.title}>{item.text}</Text>
        )}
        {item.startTime ? (
          <View style={styles.metaRow}>
            <Clock size={13} color={t.colors.accentText} />
            <Text style={styles.metaText}>{timeRange(item.startTime, item.endTime)}</Text>
          </View>
        ) : null}

        <View style={styles.dayRow}>
          <Text style={styles.day}>{day === today ? tr("common.hoy") : formatDayLine(dayKeyToDate(day))}</Text>
          {fromGym ? (
            <View style={styles.gymBadge}>
              <Lock size={13} color={t.colors.textSoft} />
              <Text style={styles.gymBadgeText}>{tr("rutina.gym.etiqueta")}</Text>
            </View>
          ) : (
          <Pressable style={[styles.editBtn, editing && styles.editBtnOn]} onPress={() => setEditing((v) => !v)}>
            {editing ? <Check size={16} color={t.colors.onAccent} /> : null}
            <Text style={[styles.editText, editing && { color: t.colors.onAccent }]}>
              {editing ? tr("common.listo") : tr("common.editar")}
            </Text>
          </Pressable>
          )}
        </View>

        {steps.length > 0 ? (
          <View accessible accessibilityLabel={tr("rutina.progresoA11y", { done: doneSteps, total: steps.length })}>
            <Text style={styles.progressText}>{tr("rutina.progreso", { done: doneSteps, total: steps.length })}</Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${pct}%` }]} />
            </View>
          </View>
        ) : null}

        <View style={{ gap: t.spacing.sm }}>
          {steps.map((s) =>
            editing && !fromGym ? (
              <StepEditor key={s.id} step={s} isPro={isPro} />
            ) : (
              <StepRow
                key={s.id}
                step={s}
                count={countOf(s.id)}
                onMark={(n) => {
                  if (future) {
                    showMiniToast(tr("rutina.diaFuturo"));
                    return;
                  }
                  const c = countOf(s.id);
                  // n < 0 = deslizar: -1 completa todas las series, -2 desmarca todo.
                  const next = n === -1 ? s.sets : n === -2 ? 0 : c === n ? n - 1 : n;
                  if (next === c) return;
                  if (next > c) playCheck();
                  else playRemove();
                  setStepCount(s.id, day, next);
                  // Todos los mini hábitos hechos → la rutina se completa; si se
                  // desmarca uno, la rutina vuelve a quedar pendiente (Oscar, 15 oct).
                  const after = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
                  const allDone = allStepsDone(after, id, day);
                  const target = timesPerDayOf(item);
                  const rc = after?.completions.find((x) => x.itemId === id && x.day === day)?.count ?? 0;
                  if (allDone && rc < target) setCount(id, day, target, undefined, true);
                  else if (!allDone && rc >= target) setCount(id, day, 0, undefined, true);
                }}
              />
            ),
          )}
        </View>

        {steps.length === 0 && !editing ? <Text style={styles.empty}>{tr("rutina.vacia")}</Text> : null}

        {canAdd ? (
          // Agregar hábito a la rutina: mismo formulario que hábitos, sin etiquetas.
          <Pressable style={styles.addHabit} onPress={() => setSheetOpen(true)} accessibilityRole="button">
            <Plus size={18} color={t.colors.onAccent} />
            <Text style={styles.addHabitTxt}>{tr("mini.titulo")}</Text>
          </Pressable>
        ) : (
          <Text style={styles.limit}>{tr("rutina.limiteGratis", { count: FREE_STEPS_PER_ROUTINE })}</Text>
        )}
      </KeyboardAwareScrollView>
      <StepHabitSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} onSave={(f) => addStep(id, f)} />
    </SafeAreaView>
  );
}

function StepRow({ step, count, onMark }: { step: RoutineStep; count: number; onMark: (n: number) => void }) {
  const [mediaOpen, setMediaOpen] = useState(false);
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const done = count >= step.sets;
  const summary = stepSummary(step);
  // Igual que las rutinas: deslizar a la derecha = listo; a la izquierda = desmarcar.
  return (
    <SwipeRow onSwipeRight={() => onMark(-1)} onSwipeLeft={() => onMark(-2)} leftLabel={tr("rutina.serie.desmarcar")}>
    <View style={[styles.step, done && styles.stepRowDone]}>
      <View style={[styles.stepBar, done && { backgroundColor: t.colors.accent }]} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={[styles.stepName, done && styles.stepDone, { flexShrink: 1 }]}>{step.text}</Text>
          {hasExerciseMedia(step) ? (
            <Pressable onPress={() => setMediaOpen(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr("rutina.media.verComo", { name: step.text })}>
              <Info size={16} color={t.colors.accent} />
            </Pressable>
          ) : null}
        </View>
        {summary ? <Text style={styles.stepSum}>{summary}</Text> : null}
        {step.note ? <Text style={styles.stepNote}>{step.note}</Text> : null}
      </View>
      <View
        style={styles.sets}
        accessibilityLabel={tr("rutina.serie.grupoA11y", { name: step.text, count, total: step.sets })}
      >
        {Array.from({ length: step.sets }, (_, i) => {
          const n = i + 1;
          const on = n <= count;
          return (
            <Pressable
              key={n}
              style={[styles.set, on && styles.setOn]}
              onPress={() => onMark(n)}
              accessibilityLabel={
                step.sets === 1 ? tr(on ? "rutina.serie.desmarcar" : "rutina.serie.marcar") : tr("rutina.serie.numero", { n })
              }
            >
              {on ? (
                <Check size={14} color={t.colors.onAccent} />
              ) : step.sets > 1 ? (
                <Text style={styles.setText}>{n}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
    <ExerciseMediaSheet step={mediaOpen ? step : null} onClose={() => setMediaOpen(false)} />
    </SwipeRow>
  );
}

type Mode = "reps" | "time" | "check";
const REST_OPTIONS: (number | null)[] = [null, 30, 60, 90, 120];

function StepEditor({ step, isPro }: { step: RoutineStep; isPro: boolean }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { updateStep, deleteStep } = useStepMutations(isPro);
  const mode: Mode = step.reps ? "reps" : step.durationSec ? "time" : "check";
  const setMode = (m: Mode) => {
    if (m === "reps") updateStep(step.id, { reps: step.reps ?? 12, durationSec: null });
    if (m === "time") updateStep(step.id, { durationSec: step.durationSec ?? 30, reps: null });
    if (m === "check") updateStep(step.id, { reps: null, durationSec: null });
  };
  const seg = <V,>(options: [V, string][], value: V, onPick: (v: V) => void) => (
    <View style={styles.seg}>
      {options.map(([v, label]) => (
        <Pressable key={String(v)} style={[styles.segBtn, value === v && styles.segOn]} onPress={() => onPick(v)}>
          <Text style={[styles.segText, value === v && { color: t.colors.onAccent }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <View style={[styles.step, { flexDirection: "column", alignItems: "stretch", gap: 10 }]}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <TextInput
          style={[styles.addInput, { flex: 1 }]}
          defaultValue={step.text}
          maxLength={200}
          accessibilityLabel={tr("rutina.editor.nombreA11y")}
          onEndEditing={(e) => {
            const v = e.nativeEvent.text.trim();
            if (v && v !== step.text) updateStep(step.id, { text: v });
          }}
        />
        <Pressable onPress={() => deleteStep(step.id)} hitSlop={8} accessibilityLabel={tr("rutina.editor.borrarA11y", { name: step.text })}>
          <Trash2 size={18} color={t.colors.danger ?? t.colors.textSoft} />
        </Pressable>
      </View>

      <Text style={styles.lbl}>{tr("rutina.editor.series")}</Text>
      <Stepper value={step.sets} min={1} max={20} onChange={(sets) => updateStep(step.id, { sets })} />

      <Text style={styles.lbl}>{tr("rutina.editor.tipo")}</Text>
      {seg<Mode>(
        [
          ["reps", tr("rutina.editor.repeticiones")],
          ["time", tr("rutina.editor.tiempo")],
          ["check", tr("rutina.editor.soloMarcar")],
        ],
        mode,
        setMode,
      )}

      {mode === "reps" ? (
        <>
          <Text style={styles.lbl}>{tr("rutina.editor.repeticiones")}</Text>
          <Stepper value={step.reps ?? 12} min={1} max={500} onChange={(reps) => updateStep(step.id, { reps })} />
        </>
      ) : null}
      {mode === "time" ? (
        <>
          <Text style={styles.lbl}>{tr("rutina.editor.tiempoPorSerie")}</Text>
          <Stepper value={step.durationSec ?? 30} min={5} max={7200} step={15} format={fmtSeconds} onChange={(durationSec) => updateStep(step.id, { durationSec })} />
        </>
      ) : null}

      <Text style={styles.lbl}>{tr("rutina.editor.peso")}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <TextInput
          style={[styles.addInput, { width: 90 }]}
          keyboardType="decimal-pad"
          defaultValue={step.weightKg != null ? String(step.weightKg) : ""}
          placeholder="—"
          placeholderTextColor={t.colors.textFaint}
          onEndEditing={(e) => {
            const v = e.nativeEvent.text.trim();
            const n = v === "" ? null : Math.round(Number(v.replace(",", ".")) * 10) / 10;
            if (n === null || (Number.isFinite(n) && n >= 0 && n <= 1000)) updateStep(step.id, { weightKg: n });
          }}
        />
        <Text style={styles.metaText}>kg</Text>
      </View>

      <Text style={styles.lbl}>{tr("rutina.editor.descanso")}</Text>
      {seg<number | null>(
        REST_OPTIONS.map((r) => [r, r === null ? tr("rutina.editor.sinDescanso") : fmtSeconds(r)]),
        step.restSec,
        (restSec) => updateStep(step.id, { restSec }),
      )}

      <TextInput
        style={styles.addInput}
        defaultValue={step.note ?? ""}
        maxLength={300}
        placeholder={tr("rutina.editor.notaPlaceholder")}
        placeholderTextColor={t.colors.textFaint}
        onEndEditing={(e) => {
          const v = e.nativeEvent.text.trim() || null;
          if (v !== step.note) updateStep(step.id, { note: v });
        }}
      />
    </View>
  );
}

function Stepper({
  value,
  min,
  max,
  step = 1,
  format,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (n: number) => string;
  onChange: (n: number) => void;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const clamp = (n: number) => Math.max(min, Math.min(max, n));
  return (
    <View style={styles.stepper}>
      <Pressable style={styles.stepperBtn} disabled={value <= min} onPress={() => onChange(clamp(value - step))} accessibilityLabel={tr("rutina.editor.menos")}>
        <Minus size={16} color={t.colors.text} />
      </Pressable>
      <Text style={styles.stepperVal}>{format ? format(value) : value}</Text>
      <Pressable style={styles.stepperBtn} disabled={value >= max} onPress={() => onChange(clamp(value + step))} accessibilityLabel={tr("rutina.editor.mas")}>
        <Plus size={16} color={t.colors.text} />
      </Pressable>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    bar: { paddingHorizontal: t.spacing.md, paddingVertical: 6 },
    backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    content: { paddingHorizontal: t.spacing.lg, paddingBottom: 60, gap: t.spacing.md },
    title: { fontSize: t.fontSize.title, fontFamily: brandFonts.h800, color: t.colors.text, lineHeight: Math.round(t.fontSize.title * 1.3) },
    titleInput: {
      fontSize: 22,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      borderBottomWidth: 1,
      borderBottomColor: t.colors.border,
      paddingVertical: 6,
    },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    metaText: { fontFamily: brandFonts.body600, fontSize: 13, color: t.colors.textSoft },
    dayRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    day: { fontFamily: brandFonts.h800, fontSize: 18, color: t.colors.textSoft },
    editBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 14,
      height: 36,
      borderRadius: t.radius.pill,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    editBtnOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
    editText: { fontFamily: brandFonts.body600, color: t.colors.text },
    gymBadge: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, height: 32, borderRadius: t.radius.pill, backgroundColor: t.colors.surface2 },
    gymBadgeText: { fontFamily: brandFonts.body600, fontSize: 12, color: t.colors.textSoft },
    progressText: { fontFamily: brandFonts.body600, fontSize: 13, color: t.colors.textSoft, marginBottom: 6 },
    track: { height: 8, borderRadius: 999, backgroundColor: t.colors.surface2, overflow: "hidden" },
    // Series, barra y progreso van en el color del TEMA (el acento que eligió la persona), no en verde.
    fill: { height: "100%", borderRadius: 999, backgroundColor: t.colors.accent },
    step: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.md,
      paddingVertical: 10,
      paddingHorizontal: 12,
      overflow: "hidden",
      borderRadius: t.radius.md,
      borderWidth: 1,
      borderBottomWidth: 3,
      borderColor: t.colors.border,
      borderBottomColor: t.colors.cardLip,
      backgroundColor: t.colors.surface,
    },
    stepRowDone: { backgroundColor: t.colors.surface2 },
    stepBar: { width: 4, alignSelf: "stretch", borderRadius: 2, backgroundColor: t.colors.border },
    stepName: { fontFamily: brandFonts.h700, fontSize: t.fontSize.card, color: t.colors.text },
    stepDone: { textDecorationLine: "line-through", color: t.colors.textSoft },
    stepSum: { fontFamily: brandFonts.body600, fontSize: 13, color: t.colors.textSoft },
    stepNote: { fontFamily: brandFonts.body, fontSize: 12, color: t.colors.textFaint },
    sets: { flexDirection: "row", flexWrap: "wrap", gap: 6, maxWidth: 150, justifyContent: "flex-end" },
    set: {
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 2,
      borderColor: t.colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    setOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
    setText: { fontFamily: brandFonts.h700, fontSize: 13, color: t.colors.textSoft },
    empty: { textAlign: "center", color: t.colors.textFaint, fontFamily: brandFonts.body600, paddingVertical: 24 },
    addRow: { flexDirection: "row", gap: 8, alignItems: "center" },
    addHabit: {
      flexDirection: "row",
      gap: 8,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.colors.accent,
      borderRadius: 999,
      paddingVertical: 14,
      marginTop: 4,
    },
    addHabitTxt: { fontFamily: brandFonts.h800, fontSize: 16, color: t.colors.onAccent },
    addInput: {
      flex: 1,
      height: 44,
      paddingHorizontal: t.spacing.md,
      borderRadius: t.radius.md,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      color: t.colors.text,
      fontFamily: brandFonts.body,
    },
    addBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: t.colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    limit: { textAlign: "center", color: t.colors.textSoft, fontFamily: brandFonts.body600, fontSize: 13 },
    lbl: { fontFamily: brandFonts.h700, fontSize: 12, color: t.colors.textFaint, textTransform: "uppercase" },
    seg: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    segBtn: {
      paddingHorizontal: 12,
      height: 34,
      justifyContent: "center",
      borderRadius: t.radius.pill,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    segOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
    segText: { fontFamily: brandFonts.body600, fontSize: 13, color: t.colors.text },
    stepper: { flexDirection: "row", alignItems: "center", gap: 12 },
    stepperBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    stepperVal: { minWidth: 56, textAlign: "center", fontFamily: brandFonts.h700, fontSize: 16, color: t.colors.text },
  });
