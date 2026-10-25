import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ApiError } from "@recallyah/api-client";
import { useAuth } from "../../src/auth/AuthContext";
import { vibrar } from "../../src/lib/sound";
import { brandFonts } from "../../src/theme/fonts";
import { useTheme } from "../../src/theme/useTheme";
import { useClock, useDayLabel } from "../../src/features/gym/GymClassesList";
import { GYM_CLASSES_KEY, respondToClass, useGymClasses, type ClassAnswers } from "../../src/features/gym/useGymClasses";

// Detalle de una clase del gimnasio + inscripción (Oscar, 17 oct). El formulario
// se arma con LOS DATOS QUE ESE GYM DECIDIÓ PEDIR: nombre y correo salen de la
// cuenta; cédula, teléfono, nivel, nota, acompañante y preguntas propias solo
// aparecen si el gimnasio los activó.

const NIVELES = ["principiante", "intermedio", "avanzado"] as const;
const REMINDERS: { min: number | null; key: string }[] = [
  { min: 30, key: "r30" },
  { min: 60, key: "r60" },
  { min: 1440, key: "r1440" },
  { min: null, key: "nunca" },
];

export default function ClaseScreen() {
  const { id, apuntar } = useLocalSearchParams<{ id: string; apuntar?: string }>();
  const t = useTheme();
  const { t: tr } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data, isLoading } = useGymClasses();
  const dayLabel = useDayLabel();
  const clock = useClock();
  const c = data?.classes.find((x) => x.id === id);

  const [form, setForm] = useState(apuntar === "1");
  const [answers, setAnswers] = useState<ClassAnswers>({});
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [companion, setCompanion] = useState(false);
  const [reminder, setReminder] = useState<number | null>(60);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Precarga: lo que ya respondió en esta clase, o lo de la última (cédula, teléfono).
  useEffect(() => {
    if (!c) return;
    const r = c.response?.status === "going" ? c.response : null;
    setAnswers({ cedula: r?.answers.cedula ?? data?.prefill.cedula, telefono: r?.answers.telefono ?? data?.prefill.telefono, nivel: r?.answers.nivel, nota: r?.answers.nota });
    setCustom(r?.answers.custom ?? {});
    setCompanion(r?.companion ?? false);
    setReminder(r ? r.reminderMin : 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.id, c?.response?.status]);

  const missing = useMemo(() => {
    if (!c) return true;
    for (const k of ["cedula", "telefono", "nivel", "nota"] as const) {
      if (c.fields[k] === "required" && !answers[k]?.trim()) return true;
    }
    return c.fields.custom.some((f) => f.mode === "required" && !custom[f.id]?.trim());
  }, [c, answers, custom]);

  if (isLoading || !c) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.bg }]}>
        {isLoading ? <ActivityIndicator style={{ flex: 1 }} color={t.colors.accent} /> : <Back onPress={() => router.back()} label={tr("tabs.rutinas.filtros.clases")} />}
      </SafeAreaView>
    );
  }

  const mine = c.response?.status;
  const f = c.fields;
  const left = c.capacity != null ? Math.max(0, c.capacity - c.seatsTaken) : null;

  async function submit(status: "going" | "declined") {
    if (!c) return;
    setBusy(true);
    setError(null);
    try {
      await respondToClass(
        c.id,
        status === "going"
          ? { status, answers: { ...answers, custom }, companion: f.acompanante && companion, reminderMin: reminder }
          : { status },
      );
      vibrar("modal-abre");
      await qc.invalidateQueries({ queryKey: GYM_CLASSES_KEY });
      router.back();
    } catch (e) {
      const code = e instanceof ApiError ? e.status : 0;
      setError(code === 400 ? tr("clases.errFalta") : code === 409 ? tr("clases.errLleno") : tr("clases.errGenerico"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.bg }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Back onPress={() => router.back()} label={tr("tabs.rutinas.filtros.clases")} />

          <View>
            <Text style={[styles.cap, { color: t.colors.textSoft, marginBottom: 4 }]}>{c.gym.toUpperCase()}</Text>
            <Text style={[styles.h1, { color: t.colors.text }]}>{c.title}</Text>
            {c.instructor ? <Text style={[styles.sub, { color: t.colors.textSoft }]}>{tr("clases.instructora")}: {c.instructor}</Text> : null}
          </View>

          <View style={[styles.table, { backgroundColor: t.colors.surface, borderColor: t.colors.border }]}>
            <Row label={tr("clases.fecha")} value={`${dayLabel(c.startsAt)} · ${clock(c.startsAt)} · ${tr("clases.min", { n: c.durationMin })}`} />
            {c.location ? <Row label={tr("clases.lugar")} value={c.location} /> : null}
            {left != null ? <Row label="" value={tr("clases.cupos", { n: c.seatsTaken, total: c.capacity })} last /> : null}
          </View>

          {c.description ? (
            <View style={{ gap: 4 }}>
              <Text style={[styles.cap, { color: t.colors.textSoft }]}>{tr("clases.descripcion").toUpperCase()}</Text>
              <Text style={[styles.p, { color: t.colors.text }]}>{c.description}</Text>
            </View>
          ) : null}

          {c.routine && c.routine.exercises.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text style={[styles.cap, { color: t.colors.textSoft }]}>{tr("clases.rutina").toUpperCase()}</Text>
              <View style={[styles.table, { backgroundColor: t.colors.surface, borderColor: t.colors.border }]}>
                {c.routine.exercises.map((e, i) => (
                  <View key={`${e.name}-${i}`} style={[styles.exRow, i > 0 && { borderTopWidth: 1, borderTopColor: t.colors.border }]}>
                    <Text style={[styles.exName, { color: t.colors.text }]} numberOfLines={2}>
                      {e.name}
                    </Text>
                    <Text style={[styles.exSum, { color: t.colors.textSoft }]}>
                      {e.sets} × {e.reps}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {mine && !form ? (
            <View style={[styles.status, { backgroundColor: t.colors.surface, borderColor: t.colors.border }]}>
              <Text style={[styles.statusTxt, { color: mine === "going" ? "#2FA46F" : t.colors.textSoft }]}>
                {mine === "going" ? tr("clases.tuRespuestaSi") : tr("clases.tuRespuestaNo")}
              </Text>
              <Pressable onPress={() => setForm(true)} accessibilityRole="button">
                <Text style={[styles.link, { color: t.colors.accent }]}>{tr("clases.cambiar")}</Text>
              </Pressable>
            </View>
          ) : null}

          {form ? (
            <View style={styles.form}>
              <Text style={[styles.cap, { color: t.colors.textSoft }]}>{tr("clases.inscripcion").toUpperCase()}</Text>
              <Text style={[styles.note, { color: t.colors.textFaint }]}>{tr("clases.pideDatos", { gym: c.gym })}</Text>

              <Field label={tr("clases.nombre")} value={user?.name ?? ""} readOnly />
              <Field label={tr("clases.correo")} value={user?.email ?? ""} readOnly />
              {f.cedula !== "off" ? (
                <Field label={tr("clases.cedula")} mode={f.cedula} value={answers.cedula ?? ""} onChange={(v) => setAnswers((a) => ({ ...a, cedula: v }))} />
              ) : null}
              {f.telefono !== "off" ? (
                <Field label={tr("clases.telefono")} mode={f.telefono} keyboard="phone-pad" value={answers.telefono ?? ""} onChange={(v) => setAnswers((a) => ({ ...a, telefono: v }))} />
              ) : null}
              {f.nivel !== "off" ? (
                <View style={{ gap: 5 }}>
                  <Label text={tr("clases.nivel")} mode={f.nivel} />
                  <View style={[styles.seg, { borderColor: t.colors.border }]}>
                    {NIVELES.map((n, i) => {
                      const on = answers.nivel === n;
                      return (
                        <Pressable
                          key={n}
                          onPress={() => setAnswers((a) => ({ ...a, nivel: n }))}
                          style={[styles.segItem, i > 0 && { borderLeftWidth: 1, borderLeftColor: t.colors.border }, on && { backgroundColor: t.colors.accent }]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: on }}
                        >
                          <Text style={[styles.segTxt, { color: on ? t.colors.onAccent : t.colors.textSoft }]}>{tr(`clases.${n}`)}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
              {f.nota !== "off" ? (
                <Field label={tr("clases.nota")} mode={f.nota} placeholder={tr("clases.notaPh")} multiline value={answers.nota ?? ""} onChange={(v) => setAnswers((a) => ({ ...a, nota: v }))} />
              ) : null}
              {f.custom.map((q) => (
                <Field key={q.id} label={q.label} mode={q.mode} value={custom[q.id] ?? ""} onChange={(v) => setCustom((x) => ({ ...x, [q.id]: v }))} />
              ))}

              {f.acompanante ? (
                <View style={styles.switchRow}>
                  <Text style={[styles.switchTxt, { color: t.colors.text }]}>{tr("clases.acompanante")}</Text>
                  <Switch value={companion} onValueChange={setCompanion} trackColor={{ true: t.colors.accent }} />
                </View>
              ) : null}

              <View style={{ gap: 5 }}>
                <Label text={tr("clases.recordarme")} />
                <View style={[styles.seg, { borderColor: t.colors.border }]}>
                  {REMINDERS.map((r, i) => {
                    const on = reminder === r.min;
                    return (
                      <Pressable
                        key={r.key}
                        onPress={() => setReminder(r.min)}
                        style={[styles.segItem, i > 0 && { borderLeftWidth: 1, borderLeftColor: t.colors.border }, on && { backgroundColor: t.colors.accent }]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                      >
                        <Text style={[styles.segTxt, { color: on ? t.colors.onAccent : t.colors.textSoft }]} numberOfLines={1}>
                          {tr(`clases.${r.key}`)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {error ? <Text style={styles.error}>{error}</Text> : null}
            </View>
          ) : null}
        </ScrollView>

        <View style={[styles.bar, { backgroundColor: t.colors.bg, borderTopColor: t.colors.border }]}>
          {form ? (
            <Pressable
              onPress={() => void submit("going")}
              disabled={busy || missing}
              style={[styles.cta, { backgroundColor: t.colors.accent, opacity: busy || missing ? 0.5 : 1, flex: 1 }]}
              accessibilityRole="button"
            >
              {busy ? <ActivityIndicator color={t.colors.onAccent} /> : <Text style={[styles.ctaTxt, { color: t.colors.onAccent }]}>{tr("clases.confirmar")}</Text>}
            </Pressable>
          ) : !mine && !c.full ? (
            <>
              <Pressable onPress={() => setForm(true)} style={[styles.cta, { backgroundColor: t.colors.accent, flex: 1 }]} accessibilityRole="button">
                <Text style={[styles.ctaTxt, { color: t.colors.onAccent }]}>{tr("clases.meApunto")}</Text>
              </Pressable>
              <Pressable
                onPress={() => void submit("declined")}
                disabled={busy}
                style={[styles.cta, styles.ctaGhost, { borderColor: t.colors.border, width: 116 }]}
                accessibilityRole="button"
              >
                {busy ? <ActivityIndicator color={t.colors.textSoft} /> : <Text style={[styles.ctaTxt, { color: t.colors.textSoft }]}>{tr("clases.noPuedo")}</Text>}
              </Pressable>
            </>
          ) : c.full && !mine ? (
            <Text style={[styles.statusTxt, { color: t.colors.textFaint, flex: 1, textAlign: "center" }]}>{tr("clases.cupoLleno")}</Text>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Back({ onPress, label }: { onPress: () => void; label: string }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={styles.back} accessibilityRole="button" accessibilityLabel={label} hitSlop={12}>
      <ChevronLeft size={26} color={t.colors.accent} strokeWidth={2.6} />
      <Text style={[styles.backTxt, { color: t.colors.accent }]}>{label}</Text>
    </Pressable>
  );
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  const t = useTheme();
  return (
    <View style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: t.colors.border }]}>
      {label ? <Text style={[styles.rowLabel, { color: t.colors.textFaint }]}>{label}</Text> : null}
      <Text style={[styles.rowValue, { color: t.colors.text }, !label && { flex: 0 }]}>{value}</Text>
    </View>
  );
}

function Label({ text, mode }: { text: string; mode?: "off" | "optional" | "required" }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  return (
    <Text style={[styles.label, { color: t.colors.text }]}>
      {text}
      {mode === "required" ? <Text style={{ color: t.colors.accent }}> *</Text> : null}
      {mode === "optional" ? <Text style={{ color: t.colors.textFaint, fontFamily: brandFonts.body600 }}> ({tr("clases.opcional")})</Text> : null}
    </Text>
  );
}

function Field({
  label,
  value,
  onChange,
  mode,
  readOnly,
  multiline,
  placeholder,
  keyboard,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  mode?: "off" | "optional" | "required";
  readOnly?: boolean;
  multiline?: boolean;
  placeholder?: string;
  keyboard?: "phone-pad";
}) {
  const t = useTheme();
  return (
    <View style={{ gap: 5 }}>
      <Label text={label} mode={mode} />
      <TextInput
        value={value}
        onChangeText={onChange}
        editable={!readOnly}
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor={t.colors.textFaint}
        keyboardType={keyboard}
        style={[
          styles.input,
          { backgroundColor: t.colors.surface, borderColor: t.colors.border, color: readOnly ? t.colors.textSoft : t.colors.text },
          multiline && { height: 64, textAlignVertical: "top", paddingTop: 10 },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 24, gap: 16 },
  back: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", marginLeft: -8 },
  backTxt: { fontFamily: brandFonts.body600, fontSize: 17, marginLeft: -2 },
  cap: { fontFamily: brandFonts.h700, fontSize: 11, letterSpacing: 1, flexShrink: 1 },
  h1: { fontFamily: brandFonts.h800, fontSize: 26 },
  sub: { fontFamily: brandFonts.body600, fontSize: 14, marginTop: 2 },
  table: { borderWidth: 1, borderRadius: 10 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  rowLabel: { fontFamily: brandFonts.body600, fontSize: 14 },
  rowValue: { fontFamily: brandFonts.h700, fontSize: 14, flex: 1, textAlign: "right" },
  p: { fontFamily: brandFonts.body600, fontSize: 14, lineHeight: 21 },
  exRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 14, paddingVertical: 11 },
  exName: { fontFamily: brandFonts.h700, fontSize: 14, flex: 1 },
  exSum: { fontFamily: brandFonts.body600, fontSize: 14 },
  status: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12 },
  statusTxt: { fontFamily: brandFonts.h700, fontSize: 14 },
  link: { fontFamily: brandFonts.h700, fontSize: 14 },
  form: { gap: 14 },
  note: { fontFamily: brandFonts.body600, fontSize: 12, lineHeight: 17, marginTop: -8 },
  label: { fontFamily: brandFonts.h700, fontSize: 12 },
  input: { minHeight: 42, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontFamily: brandFonts.body600, fontSize: 14 },
  seg: { flexDirection: "row", borderWidth: 1, borderRadius: 8, overflow: "hidden" },
  segItem: { flex: 1, height: 38, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  segTxt: { fontFamily: brandFonts.h700, fontSize: 12 },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  switchTxt: { fontFamily: brandFonts.h700, fontSize: 14 },
  error: { fontFamily: brandFonts.h700, fontSize: 13, color: "#E5484D" },
  bar: { flexDirection: "row", gap: 8, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1 },
  cta: { height: 44, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  ctaGhost: { borderWidth: 1 },
  ctaTxt: { fontFamily: brandFonts.h800, fontSize: 15 },
});
