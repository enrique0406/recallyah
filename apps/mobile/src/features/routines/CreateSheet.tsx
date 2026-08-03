import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { HabitTarget, HabitTargetType, Item, Tag, Weekday } from "@recallyah/schemas";
import { Bell, Calendar, Clock, Flame, Minus, Plus, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { BottomSheet } from "../../shell/BottomSheet";
import { dialogError } from "../../shell/dialog";
import { DayPicker } from "./DayPicker";
import { TagPicker } from "./TagPicker";
import { liveLabel } from "../../domain/lens";
import {
  deriveReminderMode,
  REMINDER_OFFSETS,
  resolveReminderTime,
  type ReminderMode,
} from "../../domain/reminder";
import { useItemMutations, type NewItemInput } from "./mutations";
import { brandFonts } from "../../theme/fonts";

type TimeMode = "none" | "morning" | "afternoon" | "exact";

const TARGET_TYPES: HabitTargetType[] = ["daily", "days_per_week", "specific_days"];

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
const pad = (n: number) => String(n).padStart(2, "0");

export function CreateSheet({
  visible,
  onClose,
  nextOrder,
  tags,
  item,
  defaultDate,
}: {
  visible: boolean;
  onClose: () => void;
  nextOrder: number;
  tags: Tag[];
  /** Si se pasa, el sheet edita ese item en vez de crear uno nuevo. */
  item?: Item | null;
  /** Si se pasa (y no hay item), crea un EVENTO anclado a esa fecha "YYYY-MM-DD". */
  defaultDate?: string;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { createItem, updateItem, setItemTags } = useItemMutations();
  const editing = !!item;
  const eventMode = !item && !!defaultDate; // crear evento de fecha fija

  const [text, setText] = useState("");
  const [timeMode, setTimeMode] = useState<TimeMode>("none");
  const [hour, setHour] = useState(7);
  const [minute, setMinute] = useState(0);
  const [days, setDays] = useState<Weekday[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [isHabit, setIsHabit] = useState(false);
  const [targetType, setTargetType] = useState<HabitTargetType>("daily");
  const [perWeek, setPerWeek] = useState(3);
  const [perDay, setPerDay] = useState(1);
  const [targetDays, setTargetDays] = useState<Weekday[]>([]);
  const [endEnabled, setEndEnabled] = useState(false);
  const [endHour, setEndHour] = useState(8);
  const [endMinute, setEndMinute] = useState(0);
  const [reminderMode, setReminderMode] = useState<ReminderMode>("none");
  const [remHour, setRemHour] = useState(7);
  const [remMinute, setRemMinute] = useState(0);
  const [saving, setSaving] = useState(false);

  // Al abrir: pre-llena desde el item (edición) o resetea (creación).
  useEffect(() => {
    if (!visible) return;
    setSaving(false);
    if (item) {
      setText(item.text);
      if (item.startTime) {
        setTimeMode("exact");
        setHour(parseInt(item.startTime.slice(0, 2), 10) || 0);
        setMinute(parseInt(item.startTime.slice(3, 5), 10) || 0);
      } else {
        setTimeMode("none");
        setHour(7);
        setMinute(0);
      }
      setDays(item.days ?? []);
      setSelectedTags(item.tags ?? []);
      setIsHabit(item.isHabit);
      const tg = item.target;
      setTargetType(tg?.type ?? "daily");
      setPerDay(tg?.type === "daily" ? tg.count ?? 1 : 1);
      setPerWeek(tg?.type === "days_per_week" ? tg.count ?? 3 : 3);
      setTargetDays(tg?.type === "specific_days" ? tg.days ?? [] : []);
      if (item.endTime) {
        setEndEnabled(true);
        setEndHour(parseInt(item.endTime.slice(0, 2), 10) || 0);
        setEndMinute(parseInt(item.endTime.slice(3, 5), 10) || 0);
      } else {
        setEndEnabled(false);
        setEndHour(8);
        setEndMinute(0);
      }
      const r = deriveReminderMode(item.reminderTime, item.startTime);
      setReminderMode(r.mode);
      setRemHour(parseInt(r.exact.slice(0, 2), 10) || 0);
      setRemMinute(parseInt(r.exact.slice(3, 5), 10) || 0);
    } else {
      setText("");
      setTimeMode("none");
      setHour(7);
      setMinute(0);
      setDays([]);
      setSelectedTags([]);
      setIsHabit(false);
      setTargetType("daily");
      setPerWeek(3);
      setPerDay(1);
      setTargetDays([]);
      setEndEnabled(false);
      setEndHour(8);
      setEndMinute(0);
      setReminderMode("none");
      setRemHour(7);
      setRemMinute(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, item]);

  const time =
    timeMode === "morning"
      ? "08:00"
      : timeMode === "afternoon"
        ? "16:00"
        : timeMode === "exact"
          ? `${pad(hour)}:${pad(minute)}`
          : undefined;
  const hasTime = !!time;
  const hasDays = days.length > 0;

  // Hora de fin: solo con hora exacta y si es posterior al inicio.
  const endTime =
    timeMode === "exact" && endEnabled ? `${pad(endHour)}:${pad(endMinute)}` : undefined;
  const validEnd = endTime && time && endTime > time ? endTime : undefined;
  // Recordatorio: hora absoluta derivada del modo (+ hora exacta si aplica).
  const reminderExact = `${pad(remHour)}:${pad(remMinute)}`;
  const reminderTime = resolveReminderTime(reminderMode, reminderExact, time);

  const buildTarget = (): HabitTarget | undefined => {
    if (!isHabit) return undefined;
    if (targetType === "days_per_week") return { type: "days_per_week", count: perWeek };
    if (targetType === "specific_days") return { type: "specific_days", days: targetDays };
    return { type: "daily", count: perDay };
  };

  const save = async () => {
    const trimmed = text.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      if (item) {
        await updateItem(item.id, {
          text: trimmed,
          startTime: time,
          // null borra explícitamente (undefined lo omitiría del PATCH).
          endTime: validEnd ?? null,
          reminderTime: reminderTime ?? null,
          days: hasDays ? days : undefined,
          isHabit,
          target: buildTarget(),
        });
        const prev = item.tags ?? [];
        const changed =
          selectedTags.length !== prev.length || selectedTags.some((tg) => !prev.includes(tg));
        if (changed) await setItemTags(item.id, selectedTags);
      } else {
        const input: NewItemInput = {
          text: trimmed,
          startTime: time,
          endTime: validEnd,
          reminderTime,
          // Evento: se ancla a la fecha y NO se sigue como hábito ni se repite.
          days: eventMode ? undefined : hasDays ? days : undefined,
          isHabit: eventMode ? false : isHabit,
          target: eventMode ? undefined : buildTarget(),
          order: nextOrder,
          archived: false,
          date: eventMode ? defaultDate : undefined,
        };
        await createItem(input, selectedTags);
      }
      onClose();
    } catch {
      setSaving(false);
      dialogError(tr("common.ups"), tr("routines.crear.errorGuardar"));
    }
  };

  const TIME_MODES: [TimeMode, string][] = [
    ["none", tr("routines.crear.horaModo.sinHora")],
    ["morning", tr("routines.crear.horaModo.manana")],
    ["afternoon", tr("routines.crear.horaModo.tarde")],
    ["exact", tr("routines.crear.horaModo.exacta")],
  ];

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.head}>
        <Text style={styles.headTitle}>
          {editing
            ? tr("routines.crear.tituloEditar")
            : eventMode
              ? tr("routines.crear.tituloNuevoEvento")
              : tr("routines.crear.tituloNuevaRutina")}
        </Text>
        <Pressable style={styles.x} onPress={onClose} accessibilityLabel={tr("common.cerrar")}>
          <X size={18} color={t.colors.textSoft} />
        </Pressable>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.body}
      >
        <TextInput
          style={styles.bigInput}
          placeholder={tr("routines.crear.placeholderTexto")}
          placeholderTextColor={t.colors.textFaint}
          value={text}
          onChangeText={setText}
          autoFocus
          returnKeyType="done"
        />

        {/* Hora */}
        <View style={styles.field}>
          <View style={styles.label}>
            <Clock size={14} color={t.colors.textFaint} />
            <Text style={styles.labelText}>{tr("routines.crear.hora")}</Text>
          </View>
          <View style={styles.chipRow}>
            {TIME_MODES.map(([mode, lbl]) => {
              const on = timeMode === mode;
              return (
                <Pressable
                  key={mode}
                  style={[styles.chip, on && styles.chipOn]}
                  onPress={() => setTimeMode(mode)}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{lbl}</Text>
                </Pressable>
              );
            })}
          </View>
          {timeMode === "exact" ? (
            <>
              <View style={styles.timeWheels}>
                <NumberStrip values={HOURS} value={hour} onChange={setHour} t={t} label={tr("routines.crear.hora")} />
                <Text style={styles.colon}>:</Text>
                <NumberStrip values={MINUTES} value={minute} onChange={setMinute} t={t} label={tr("routines.crear.min")} />
              </View>
              <View style={styles.endRow}>
                <Text style={styles.endLabel}>{tr("routines.crear.horaDeFin")}</Text>
                <Pressable
                  style={[styles.switch, endEnabled && styles.switchOn]}
                  onPress={() => setEndEnabled((v) => !v)}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: endEnabled }}
                >
                  <View style={[styles.knob, endEnabled && styles.knobOn]} />
                </Pressable>
              </View>
              {endEnabled ? (
                <View style={styles.timeWheels}>
                  <NumberStrip values={HOURS} value={endHour} onChange={setEndHour} t={t} label={tr("routines.crear.horaFin")} />
                  <Text style={styles.colon}>:</Text>
                  <NumberStrip values={MINUTES} value={endMinute} onChange={setEndMinute} t={t} label={tr("routines.crear.minFin")} />
                </View>
              ) : null}
              {endEnabled && endTime && !validEnd ? (
                <Text style={styles.warn}>{tr("routines.crear.avisoHoraFin")}</Text>
              ) : null}
            </>
          ) : null}
        </View>

        {/* Recordatorio */}
        <View style={styles.field}>
          <View style={styles.label}>
            <Bell size={14} color={t.colors.textFaint} />
            <Text style={styles.labelText}>{tr("routines.crear.recordatorio")}</Text>
          </View>
          <View style={styles.chipRow}>
            <Pressable
              style={[styles.chip, reminderMode === "none" && styles.chipOn]}
              onPress={() => setReminderMode("none")}
            >
              <Text style={[styles.chipText, reminderMode === "none" && styles.chipTextOn]}>
                {tr("routines.crear.sinAviso")}
              </Text>
            </Pressable>
            {REMINDER_OFFSETS.map((o) => {
              const on = reminderMode === o.key;
              return (
                <Pressable
                  key={o.key}
                  style={[styles.chip, on && styles.chipOn, !hasTime && styles.chipDisabled]}
                  onPress={() => hasTime && setReminderMode(o.key)}
                  disabled={!hasTime}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{tr(o.label)}</Text>
                </Pressable>
              );
            })}
            <Pressable
              style={[styles.chip, reminderMode === "exact" && styles.chipOn]}
              onPress={() => setReminderMode("exact")}
            >
              <Text style={[styles.chipText, reminderMode === "exact" && styles.chipTextOn]}>
                {tr("routines.crear.horaExacta")}
              </Text>
            </Pressable>
          </View>
          {reminderMode === "exact" ? (
            <View style={styles.timeWheels}>
              <NumberStrip values={HOURS} value={remHour} onChange={setRemHour} t={t} label={tr("routines.crear.horaAviso")} />
              <Text style={styles.colon}>:</Text>
              <NumberStrip values={MINUTES} value={remMinute} onChange={setRemMinute} t={t} label={tr("routines.crear.minAviso")} />
            </View>
          ) : null}
          {!hasTime && reminderMode !== "none" && reminderMode !== "exact" ? (
            <Text style={styles.warn}>{tr("routines.crear.avisoNecesitaHora")}</Text>
          ) : null}
        </View>

        {/* Días (recurrencia) — no aplica a un evento de fecha fija. */}
        {!eventMode && (
          <View style={styles.field}>
            <View style={styles.label}>
              <Calendar size={14} color={t.colors.textFaint} />
              <Text style={styles.labelText}>{tr("routines.crear.dias")}</Text>
            </View>
            <DayPicker value={days} onChange={setDays} />
          </View>
        )}

        {/* Tags */}
        <View style={styles.field}>
          <View style={styles.label}>
            <Text style={styles.labelText}>{tr("routines.crear.tags")}</Text>
          </View>
          <TagPicker available={tags} selected={selectedTags} onChange={setSelectedTags} />
        </View>

        {/* Hábito — no aplica a un evento de fecha fija. */}
        {!eventMode && (
          <View style={styles.toggleRow}>
            <View style={styles.label}>
              <Flame size={15} color={t.colors.streak} />
              <Text style={styles.toggleLabel}>{tr("routines.crear.seguirComoHabito")}</Text>
            </View>
            <Pressable
              style={[styles.switch, isHabit && styles.switchOn]}
              onPress={() => setIsHabit((v) => !v)}
              accessibilityRole="switch"
              accessibilityState={{ checked: isHabit }}
            >
              <View style={[styles.knob, isHabit && styles.knobOn]} />
            </Pressable>
          </View>
        )}

        {!eventMode && isHabit ? (
          <View style={styles.field}>
            <View style={styles.chipRow}>
              {TARGET_TYPES.map((tt) => {
                const on = targetType === tt;
                return (
                  <Pressable
                    key={tt}
                    style={[styles.chip, on && styles.chipOn]}
                    onPress={() => setTargetType(tt)}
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
                    onPress={() => setPerDay((n) => Math.max(1, n - 1))}
                    disabled={perDay <= 1}
                  >
                    <Minus size={16} color={t.colors.text} />
                  </Pressable>
                  <Text style={styles.stepValue}>{perDay}</Text>
                  <Pressable
                    style={styles.stepBtn}
                    onPress={() => setPerDay((n) => Math.min(10, n + 1))}
                    disabled={perDay >= 10}
                  >
                    <Plus size={16} color={t.colors.text} />
                  </Pressable>
                </View>
              </View>
            ) : null}
            {targetType === "days_per_week" ? (
              <View style={[styles.chipRow, { marginTop: 8 }]}>
                {[1, 2, 3, 4, 5, 6, 7].map((n) => {
                  const on = perWeek === n;
                  return (
                    <Pressable
                      key={n}
                      style={[styles.chip, on && styles.chipOn]}
                      onPress={() => setPerWeek(n)}
                    >
                      <Text style={[styles.chipText, on && styles.chipTextOn]}>{n}×</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            {targetType === "specific_days" ? (
              <View style={{ marginTop: 8 }}>
                <DayPicker value={targetDays} onChange={setTargetDays} />
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.liveLabel}>
          <Text style={styles.liveLabelText}>{liveLabel(hasTime, hasDays, isHabit)}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.save,
            pressed && text.trim() && !saving && styles.savePressed,
            !text.trim() && styles.saveDisabled,
          ]}
          disabled={!text.trim() || saving}
          onPress={save}
        >
          {saving ? (
            <ActivityIndicator color={t.colors.onAccent} />
          ) : (
            <Text style={styles.saveText}>{editing ? tr("common.guardarCambios") : tr("common.guardar")}</Text>
          )}
        </Pressable>
      </View>
    </BottomSheet>
  );
}

// Tira horizontal de números seleccionables (hora / minuto).
function NumberStrip({
  values,
  value,
  onChange,
  t,
  label,
}: {
  values: number[];
  value: number;
  onChange: (n: number) => void;
  t: Theme;
  label: string;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 6, alignItems: "center" }}
      accessibilityLabel={label}
    >
      {values.map((n) => {
        const on = n === value;
        return (
          <Pressable
            key={n}
            onPress={() => onChange(n)}
            style={{
              width: 44,
              height: 40,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: on ? t.colors.accent : t.colors.surface2,
              borderBottomWidth: on ? 3 : 0,
              borderBottomColor: t.colors.accentDeep,
            }}
          >
            <Text
              style={{
                fontSize: 17,
                fontFamily: brandFonts.h700,
                color: on ? t.colors.onAccent : t.colors.text,
              }}
            >
              {pad(n)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    head: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    headTitle: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      letterSpacing: 0.5,
      color: t.colors.textFaint,
    },
    x: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    body: { maxHeight: 460 },
    bigInput: {
      fontSize: 22,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
      paddingVertical: 8,
    },
    field: { borderTopWidth: 1, borderTopColor: t.colors.border, paddingTop: 14, marginTop: 14 },
    label: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 10 },
    labelText: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      letterSpacing: 0.5,
      color: t.colors.textFaint,
    },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: {
      paddingVertical: 9,
      paddingHorizontal: 14,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surface2,
    },
    chipOn: {
      backgroundColor: t.colors.accent,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.accentDeep,
    },
    chipText: { fontSize: 14, fontFamily: brandFonts.body600, color: t.colors.textSoft },
    chipTextOn: { color: t.colors.onAccent, fontFamily: brandFonts.h700 },
    chipDisabled: { opacity: 0.4 },
    timeWheels: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
    colon: { fontSize: 20, fontFamily: brandFonts.h700, color: t.colors.textSoft },
    endRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 12,
    },
    endLabel: { fontSize: 15, fontFamily: brandFonts.body600, color: t.colors.textSoft },
    warn: { fontSize: 13, fontFamily: brandFonts.body, color: t.colors.dangerText, marginTop: 8 },
    toggleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
      paddingTop: 14,
      marginTop: 14,
    },
    toggleLabel: { fontSize: 16, fontFamily: brandFonts.body600, color: t.colors.text },
    switch: {
      width: 50,
      height: 30,
      borderRadius: 15,
      backgroundColor: t.colors.border,
      justifyContent: "center",
    },
    switchOn: { backgroundColor: t.colors.accent },
    knob: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: t.colors.onAccent,
      marginLeft: 3,
    },
    knobOn: { marginLeft: 23 },
    perDayRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 10,
    },
    perDayLabel: { fontSize: 15, color: t.colors.textSoft, fontFamily: brandFonts.body600 },
    stepper: { flexDirection: "row", alignItems: "center", gap: 14 },
    stepBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    stepValue: { fontSize: 18, fontFamily: brandFonts.h800, color: t.colors.text, minWidth: 20, textAlign: "center" },
    footer: {
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
      paddingTop: 12,
      marginTop: 8,
      gap: 10,
    },
    liveLabel: {
      backgroundColor: t.colors.accentSoft,
      borderRadius: t.radius.md,
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    liveLabelText: { fontSize: 13, fontFamily: brandFonts.body600, color: t.colors.accentText },
    save: {
      height: 52,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.accent,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.accentDeep,
      alignItems: "center",
      justifyContent: "center",
    },
    savePressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
    saveDisabled: { opacity: 0.45 },
    saveText: { fontSize: 17, fontFamily: brandFonts.h800, color: t.colors.onAccent },
  });
