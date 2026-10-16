import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, ChevronUp, Clock, Minus, Plus, Repeat, X } from "lucide-react-native";
import { BottomSheet } from "../../shell/BottomSheet";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { makeStyles as makeSheetStyles } from "./CreateSheet";
import type { StepFields } from "./steps";

// Formulario de mini hábito (Oscar, 16 oct: "flexible y fácil"). Sirve igual para
// gimnasio, lectura, agua o meditación:
//  1. Nombre, con ideas rápidas que ya traen cómo se miden.
//  2. ¿Cómo se mide? Solo marcar · Series (× repeticiones) · Tiempo.
//  3. Más detalles plegado: peso, descanso entre series y nota.
//  4. "Guardar y agregar otro" para cargar varios seguidos.
type Modo = "marcar" | "series" | "tiempo";
type Idea = { key: string; modo: Modo; sets?: number; reps?: number; sec?: number };

const IDEAS: Idea[] = [
  { key: "sentadillas", modo: "series", sets: 3, reps: 12 },
  { key: "flexiones", modo: "series", sets: 3, reps: 10 },
  { key: "plancha", modo: "tiempo", sets: 3, sec: 30 },
  { key: "abdominales", modo: "series", sets: 3, reps: 15 },
  { key: "estirar", modo: "tiempo", sets: 1, sec: 300 },
  { key: "correr", modo: "tiempo", sets: 1, sec: 1200 },
  { key: "leer", modo: "tiempo", sets: 1, sec: 600 },
  { key: "meditar", modo: "tiempo", sets: 1, sec: 300 },
  { key: "agua", modo: "series", sets: 8 },
  { key: "caminar", modo: "tiempo", sets: 1, sec: 1800 },
];
const SECS = [30, 60, 300, 600, 900, 1200, 1800];
const RESTS = [0, 30, 60, 90, 120];

export function StepHabitSheet({
  visible,
  onClose,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (fields: StepFields & { text: string }) => boolean;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const sheet = useMemo(() => makeSheetStyles(t), [t]);
  const styles = useMemo(() => makeStyles(t), [t]);

  const [text, setText] = useState("");
  const [modo, setModo] = useState<Modo>("marcar");
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(12);
  const [sec, setSec] = useState(300);
  const [mas, setMas] = useState(false);
  const [peso, setPeso] = useState("");
  const [descanso, setDescanso] = useState(0);
  const [nota, setNota] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);

  const reset = () => {
    setText("");
    setModo("marcar");
    setSets(3);
    setReps(12);
    setSec(300);
    setMas(false);
    setPeso("");
    setDescanso(0);
    setNota("");
  };
  useEffect(() => {
    if (visible) {
      reset();
      setAviso(null);
    }
  }, [visible]);

  const usarIdea = (i: Idea) => {
    setText(tr(`mini.i.${i.key}`));
    setModo(i.modo);
    if (i.sets) setSets(i.sets);
    setReps(i.reps ?? 0);
    if (i.sec) setSec(i.sec);
  };

  const guardar = (otro: boolean) => {
    const nombre = text.trim();
    if (!nombre) return;
    const kg = Number.parseFloat(peso.replace(",", "."));
    const fields: StepFields & { text: string } = {
      text: nombre,
      sets: modo === "marcar" ? 1 : sets,
      reps: modo === "series" && reps > 0 ? reps : null,
      durationSec: modo === "tiempo" ? sec : null,
      weightKg: Number.isFinite(kg) && kg > 0 ? kg : null,
      restSec: modo !== "marcar" && descanso > 0 ? descanso : null,
      note: nota.trim() || null,
    };
    if (!onSave(fields)) return;
    if (otro) {
      reset();
      setAviso(tr("mini.agregado", { nombre }));
    } else onClose();
  };

  const fmtSec = (s: number) => (s < 60 ? tr("mini.seg", { n: s }) : tr("mini.min", { n: Math.round(s / 60) }));

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={sheet.head}>
        <Text style={sheet.headTitle}>{tr("mini.titulo")}</Text>
        <Pressable style={sheet.x} onPress={onClose} accessibilityLabel={tr("common.cerrar")}>
          <X size={18} color={t.colors.textSoft} />
        </Pressable>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={sheet.body}>
        {aviso ? (
          <View style={styles.aviso}>
            <Check size={14} color="#2F8F5B" />
            <Text style={styles.avisoTxt}>{aviso}</Text>
          </View>
        ) : null}

        <TextInput
          style={sheet.bigInput}
          value={text}
          onChangeText={setText}
          placeholder={tr("mini.placeholder")}
          placeholderTextColor={t.colors.textFaint}
          maxLength={200}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={() => guardar(false)}
        />

        {/* Ideas rápidas: tocar una llena el nombre y cómo se mide. */}
        {!text.trim() ? (
          <View style={sheet.field}>
            <Text style={sheet.labelText}>{tr("mini.ideas")}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ideas} keyboardShouldPersistTaps="handled">
              {IDEAS.map((i) => (
                <Pressable key={i.key} style={sheet.chip} onPress={() => usarIdea(i)}>
                  <Text style={sheet.chipText}>{tr(`mini.i.${i.key}`)}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* ¿Cómo se mide? */}
        <View style={sheet.field}>
          <Text style={[sheet.labelText, { marginBottom: 10 }]}>{tr("mini.como")}</Text>
          <View style={styles.modos}>
            {(
              [
                ["marcar", Check, "mini.marcar", "mini.marcarDesc"],
                ["series", Repeat, "mini.series", "mini.seriesDesc"],
                ["tiempo", Clock, "mini.tiempo", "mini.tiempoDesc"],
              ] as const
            ).map(([k, Icon, title, desc]) => {
              const on = modo === k;
              return (
                <Pressable key={k} style={[styles.modo, on && styles.modoOn]} onPress={() => setModo(k)} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                  <Icon size={20} color={on ? t.colors.accentText : t.colors.textSoft} />
                  <Text style={[styles.modoTitle, on && { color: t.colors.accentText }]}>{tr(title)}</Text>
                  <Text style={styles.modoDesc}>{tr(desc)}</Text>
                </Pressable>
              );
            })}
          </View>

          {modo === "series" ? (
            <View style={styles.block}>
              <Stepper label={tr("mini.nSeries")} value={sets} min={1} max={20} onChange={setSets} styles={styles} t={t} />
              <Stepper label={tr("mini.reps")} value={reps} min={0} max={100} onChange={setReps} styles={styles} t={t} zeroLabel={tr("mini.sinContar")} />
            </View>
          ) : null}

          {modo === "tiempo" ? (
            <View style={styles.block}>
              <View style={sheet.chipRow}>
                {SECS.map((s) => (
                  <Pressable key={s} style={[sheet.chip, sec === s && sheet.chipOn]} onPress={() => setSec(s)}>
                    <Text style={[sheet.chipText, sec === s && sheet.chipTextOn]}>{fmtSec(s)}</Text>
                  </Pressable>
                ))}
              </View>
              <Stepper label={tr("mini.vecesTiempo")} value={sets} min={1} max={20} onChange={setSets} styles={styles} t={t} />
            </View>
          ) : null}
        </View>

        {/* Más detalles (opcional) */}
        <Pressable style={styles.masBtn} onPress={() => setMas((v) => !v)} accessibilityRole="button">
          <Text style={styles.masTxt}>{tr("mini.mas")}</Text>
          {mas ? <ChevronUp size={16} color={t.colors.textSoft} /> : <ChevronDown size={16} color={t.colors.textSoft} />}
        </Pressable>
        {mas ? (
          <View style={styles.block}>
            <Text style={styles.small}>{tr("mini.peso")}</Text>
            <TextInput style={styles.input} value={peso} onChangeText={setPeso} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={t.colors.textFaint} />
            {modo !== "marcar" ? (
              <>
                <Text style={styles.small}>{tr("mini.descanso")}</Text>
                <View style={sheet.chipRow}>
                  {RESTS.map((s) => (
                    <Pressable key={s} style={[sheet.chip, descanso === s && sheet.chipOn]} onPress={() => setDescanso(s)}>
                      <Text style={[sheet.chipText, descanso === s && sheet.chipTextOn]}>{s === 0 ? "—" : fmtSec(s)}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
            <Text style={styles.small}>{tr("mini.nota")}</Text>
            <TextInput style={styles.input} value={nota} onChangeText={setNota} maxLength={300} placeholderTextColor={t.colors.textFaint} />
          </View>
        ) : null}
      </ScrollView>

      <View style={[sheet.footer, { gap: 8 }]}>
        <Pressable
          style={({ pressed }) => [sheet.save, pressed && !!text.trim() && sheet.savePressed, !text.trim() && sheet.saveDisabled]}
          disabled={!text.trim()}
          onPress={() => guardar(false)}
        >
          <Text style={sheet.saveText}>{tr("mini.guardar")}</Text>
        </Pressable>
        <Pressable disabled={!text.trim()} onPress={() => guardar(true)} style={[styles.otro, !text.trim() && { opacity: 0.4 }]} accessibilityRole="button">
          <Text style={styles.otroTxt}>{tr("mini.otro")}</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  styles,
  t,
  zeroLabel,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  styles: Styles;
  t: Theme;
  zeroLabel?: string;
}) {
  return (
    <View style={styles.stepRow}>
      <Text style={styles.stepLbl}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable style={styles.stepBtn} onPress={() => onChange(Math.max(min, value - 1))} disabled={value <= min}>
          <Minus size={16} color={t.colors.text} />
        </Pressable>
        <Text style={styles.stepVal}>{value === 0 && zeroLabel ? zeroLabel : value}</Text>
        <Pressable style={styles.stepBtn} onPress={() => onChange(Math.min(max, value + 1))} disabled={value >= max}>
          <Plus size={16} color={t.colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

type Styles = ReturnType<typeof makeStyles>;
const makeStyles = (t: Theme) =>
  StyleSheet.create({
    aviso: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#E6F5EC", borderRadius: 10, padding: 8, marginBottom: 8 },
    avisoTxt: { fontFamily: brandFonts.body600, fontSize: 13, color: "#2F8F5B" },
    ideas: { gap: 8, paddingTop: 8 },
    modos: { flexDirection: "row", gap: 8 },
    modo: {
      flex: 1,
      alignItems: "center",
      gap: 4,
      paddingVertical: 12,
      paddingHorizontal: 6,
      borderRadius: 14,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    modoOn: { borderColor: t.colors.accent, backgroundColor: t.colors.surface2 },
    modoTitle: { fontFamily: brandFonts.h700, fontSize: 13, color: t.colors.text, textAlign: "center" },
    modoDesc: { fontFamily: brandFonts.body500, fontSize: 11, color: t.colors.textFaint, textAlign: "center" },
    block: { gap: 10, marginTop: 12 },
    stepRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    stepLbl: { fontFamily: brandFonts.body600, fontSize: 15, color: t.colors.textSoft, flexShrink: 1 },
    stepper: { flexDirection: "row", alignItems: "center", gap: 12 },
    stepBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: t.colors.border,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.colors.surface,
    },
    stepVal: { fontFamily: brandFonts.h800, fontSize: 17, color: t.colors.text, minWidth: 28, textAlign: "center" },
    masBtn: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 14, alignSelf: "flex-start" },
    masTxt: { fontFamily: brandFonts.h700, fontSize: 14, color: t.colors.textSoft },
    small: { fontFamily: brandFonts.body600, fontSize: 13, color: t.colors.textFaint },
    input: {
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontFamily: brandFonts.body600,
      fontSize: 15,
      color: t.colors.text,
      backgroundColor: t.colors.surface,
    },
    otro: { alignItems: "center", paddingVertical: 8 },
    otroTxt: { fontFamily: brandFonts.h700, fontSize: 14, color: t.colors.accentText },
  });
