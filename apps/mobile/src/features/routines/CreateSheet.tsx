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
import type { HabitTarget, Item, Tag, Weekday } from "@recallyah/schemas";
import { ApiError } from "@recallyah/api-client";
import { useRouter } from "expo-router";
import {
  Bell,
  Calendar,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Minus,
  Plus,
  X,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { FlameIcon } from "../../components/FlameIcon";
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
import { addDays, dayKeyToDate, formatToday, toDayKey, todayKey } from "../../domain/dates";
import { useItemMutations, type NewItemInput } from "./mutations";
import { brandFonts } from "../../theme/fonts";
import { StylePickerSheet } from "../store/StylePickerSheet";
import { normalizeTagName } from "../../domain/tags";
import { usePlan } from "../config/pro";

type TimeMode = "none" | "morning" | "afternoon" | "exact";
type Kind = "routine" | "habit" | "event";

const pad = (n: number) => String(n).padStart(2, "0");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function addMinutes(hhmm: string, mins: number): string | undefined {
  const [h, m] = hhmm.split(":").map(Number);
  const total = h * 60 + m + mins;
  if (total >= 24 * 60) return undefined;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

function durationBetween(start?: string, end?: string): number {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const d = eh * 60 + em - (sh * 60 + sm);
  return d > 0 ? d : 0;
}

export interface CreateSheetDefaults {
  text?: string;
  tags?: string[];
  startTime?: string;
  endTime?: string;
  days?: Weekday[];
  /** Tipo inicial al crear. El onboarding abre en hábito, no en rutina. */
  kind?: Kind;
  /** Días por semana del hábito (1–6 → days_per_week; 7 → diario). */
  daysPerWeek?: number;
}

export const DURATION_MINS = [10, 15, 20, 30, 45, 60] as const;

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export function CreateSheet({
  visible,
  onClose,
  nextOrder,
  tags,
  item,
  defaultDate,
  defaults,
  preferredTagColors,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  nextOrder: number;
  tags: Tag[];
  /** Si se pasa, el sheet edita ese item en vez de crear uno nuevo. */
  item?: Item | null;
  /** Si se pasa (y no hay item), crea un EVENTO anclado a esa fecha "YYYY-MM-DD". */
  defaultDate?: string;
  /** Valores iniciales al crear (onboarding y atajos). */
  defaults?: CreateSheetDefaults;
  preferredTagColors?: Record<string, string>;
  /** Tras crear (no editar) con éxito, antes de cerrar. */
  onSaved?: () => void;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();
  const { createItem, updateItem, setItemTags, updateTagColor, updateTagSkin } = useItemMutations();
  const editing = !!item;
  const { isPro, canAddKind } = usePlan();
  // Mini hábitos de la rutina nueva: cada rutina trae 3 (Oscar). Opcionales.

  const [text, setText] = useState("");
  const [kind, setKind] = useState<Kind>("routine");
  const [eventDate, setEventDate] = useState(todayKey());
  const [timeMode, setTimeMode] = useState<TimeMode>("none");
  const [hour, setHour] = useState(7);
  const [minute, setMinute] = useState(0);
  const [days, setDays] = useState<Weekday[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [perDay, setPerDay] = useState(1);
  const [weekCount, setWeekCount] = useState<number | undefined>(undefined);
  const [durationMin, setDurationMin] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [styleTag, setStyleTag] = useState<Tag | null>(null);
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
      setKind(item.date ? "event" : item.isHabit ? "habit" : "routine");
      setEventDate(item.date ?? todayKey());
      const tg = item.target;
      setPerDay(tg?.type === "daily" ? tg.count ?? 1 : 1);
      setWeekCount(tg?.type === "days_per_week" ? tg.count : undefined);
      setDurationMin(
        item.date
          ? durationBetween(item.startTime, item.endTime) || item.repDurationMin || 0
          : (item.repDurationMin ?? 0),
      );
      setMoreOpen(false);
      setStyleTag(null);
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
      setText(defaults?.text ?? "");
      if (defaults?.startTime) {
        setTimeMode("exact");
        setHour(parseInt(defaults.startTime.slice(0, 2), 10) || 0);
        setMinute(parseInt(defaults.startTime.slice(3, 5), 10) || 0);
      } else {
        setTimeMode("none");
        setHour(7);
        setMinute(0);
      }
      setDays(defaults?.days ?? []);
      setSelectedTags((defaults?.tags ?? []).map(normalizeTagName).filter(Boolean));
      setKind(defaultDate ? "event" : (defaults?.kind ?? "routine"));
      setEventDate(defaultDate ?? todayKey());
      setPerDay(1);
      setWeekCount(
        typeof defaults?.daysPerWeek === "number" && defaults.daysPerWeek >= 1 && defaults.daysPerWeek < 7
          ? Math.round(defaults.daysPerWeek)
          : undefined,
      );
      setDurationMin(0);
      setMoreOpen(!!defaults?.endTime);
      setStyleTag(null);
      if (defaults?.endTime) {
        setEndEnabled(true);
        setEndHour(parseInt(defaults.endTime.slice(0, 2), 10) || 0);
        setEndMinute(parseInt(defaults.endTime.slice(3, 5), 10) || 0);
      } else {
        setEndEnabled(false);
        setEndHour(8);
        setEndMinute(0);
      }
      setReminderMode("none");
      setRemHour(7);
      setRemMinute(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, item, defaultDate]);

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

  const isHabit = kind === "habit";
  const isEvent = kind === "event";
  const eventEnd = isEvent && time && durationMin > 0 ? addMinutes(time, durationMin) : undefined;
  const resolvedEnd = isEvent ? eventEnd : validEnd;
  const buildTarget = (): HabitTarget | undefined => {
    if (kind !== "habit") return undefined;
    if (weekCount != null && weekCount >= 1 && weekCount < 7) {
      return { type: "days_per_week", count: weekCount };
    }
    return { type: "daily", count: perDay };
  };

  const save = async () => {
    const trimmed = text.trim();
    if (!trimmed || saving) return;
    // Cupo del plan gratis por tipo (al crear, o al cambiar de tipo al editar).
    const prevKind = item ? (item.date ? "event" : item.isHabit ? "habit" : "routine") : null;
    if (prevKind !== kind && !canAddKind(kind)) return;
    setSaving(true);
    try {
      const payload = {
        text: trimmed,
        startTime: time,
        endTime: resolvedEnd ?? null,
        reminderTime: reminderTime ?? null,
        days: kind === "routine" && hasDays ? days : [],
        isHabit,
        target: buildTarget(),
        date: isEvent ? eventDate : null,
        repDurationMin: !isEvent && durationMin > 0 ? durationMin : null,
      };
      if (item) {
        await updateItem(item.id, payload);
        const prev = item.tags ?? [];
        const changed =
          selectedTags.length !== prev.length || selectedTags.some((tg) => !prev.includes(tg));
        if (changed) await setItemTags(item.id, selectedTags, preferredTagColors);
      } else {
        const input: NewItemInput = {
          ...payload,
          date: isEvent ? eventDate : undefined,
          order: nextOrder,
          archived: false,
        };
        const id = await createItem(input, selectedTags, preferredTagColors);
        onSaved?.();
        // Rutina nueva (Oscar, 16 oct): se abre la rutina con el formulario para
        // agregarle hábitos (mismo formulario que hábitos, sin etiquetas).
        if (kind === "routine") {
          onClose();
          router.push({ pathname: "/rutina/[id]", params: { id, agregar: "1" } } as never);
          return;
        }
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
      {styleTag ? (
        <StylePickerSheet
          embedded
          tag={styleTag}
          tags={tags}
          onClose={() => setStyleTag(null)}
          onGoStore={() => {
            setStyleTag(null);
            onClose();
            router.push("/tienda");
          }}
          onEquipSkin={(skinId) => {
            updateTagSkin(styleTag.id, skinId).catch((e: unknown) => {
              const msg = e instanceof ApiError ? e.message : tr("store.stylePicker.errorSkin");
              void dialogError(tr("common.ups"), msg);
            });
          }}
          onApply={(color) => {
            const id = styleTag.id;
            setStyleTag(null);
            updateTagColor(id, color).catch((e: unknown) => {
              const msg = e instanceof ApiError ? e.message : tr("store.stylePicker.errorEstilo");
              void dialogError(tr("common.ups"), msg);
            });
          }}
        />
      ) : (
        <>
      <View style={styles.head}>
        <Text style={styles.headTitle}>
          {editing
            ? isEvent
              ? tr("routines.crear.tituloEditarEvento")
              : isHabit
                ? tr("routines.crear.tituloEditarHabito")
                : tr("routines.crear.tituloEditar")
            : isEvent
              ? tr("routines.crear.tituloNuevoEvento")
              : isHabit
                ? tr("routines.crear.tituloNuevoHabito")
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
        <View style={styles.chipRow}>
          {(
            [
              ["routine", tr("routines.crear.tipoRutina"), null],
              ["habit", tr("routines.crear.tipoHabito"), "flame"],
              ["event", tr("routines.crear.tipoEvento"), "cal"],
            ] as const
          ).map(([key, lbl, icon]) => {
            const on = kind === key;
            return (
              <Pressable key={key} style={[styles.kindBox, on && styles.kindBoxOn]} onPress={() => setKind(key)}>
                {icon === "flame" ? (
                  <FlameIcon size={14} />
                ) : icon === "cal" ? (
                  <CalendarDays size={14} color={on ? t.colors.accent : t.colors.textSoft} />
                ) : null}
                <Text style={[styles.kindBoxText, on && styles.kindBoxTextOn]}>{lbl}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.kindHint}>{tr(`routines.crear.desc.${kind}`)}</Text>

        <TextInput
          style={styles.bigInput}
          placeholder={
            isEvent ? tr("routines.crear.placeholderEvento") : tr("routines.crear.placeholderTexto")
          }
          placeholderTextColor={t.colors.textFaint}
          value={text}
          onChangeText={setText}
          autoFocus
          returnKeyType="done"
        />

        {isEvent ? (
          <View style={styles.field}>
            <View style={styles.label}>
              <Calendar size={14} color={t.colors.textFaint} />
              <Text style={styles.labelText}>{tr("routines.crear.fecha")}</Text>
            </View>
            <View style={styles.dateRow}>
              <Pressable
                style={styles.dateNav}
                onPress={() => setEventDate(toDayKey(addDays(dayKeyToDate(eventDate), -1)))}
                accessibilityLabel={tr("tabs.calendario.mesAnterior")}
              >
                <ChevronLeft size={20} color={t.colors.text} />
              </Pressable>
              <Text style={styles.dateLabel}>{cap(formatToday(dayKeyToDate(eventDate)))}</Text>
              <Pressable
                style={styles.dateNav}
                onPress={() => setEventDate(toDayKey(addDays(dayKeyToDate(eventDate), 1)))}
                accessibilityLabel={tr("tabs.calendario.mesSiguiente")}
              >
                <ChevronRight size={20} color={t.colors.text} />
              </Pressable>
              {eventDate !== todayKey() ? (
                <Pressable style={styles.chip} onPress={() => setEventDate(todayKey())}>
                  <Text style={styles.chipText}>{tr("common.hoy")}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}

        {isHabit ? (
          <View style={styles.field}>
            {weekCount != null ? (
              <View style={styles.perDayRow}>
                <Text style={styles.perDayLabel}>{tr("habits.detalle.objetivoTipo.days_per_week")}</Text>
                <View style={styles.stepper}>
                  <Pressable
                    style={styles.stepBtn}
                    onPress={() => setWeekCount((n) => Math.max(1, (n ?? 1) - 1))}
                    disabled={(weekCount ?? 1) <= 1}
                  >
                    <Minus size={16} color={t.colors.text} />
                  </Pressable>
                  <Text style={styles.stepValue}>{weekCount}</Text>
                  <Pressable
                    style={styles.stepBtn}
                    onPress={() => setWeekCount((n) => Math.min(6, (n ?? 1) + 1))}
                    disabled={(weekCount ?? 1) >= 6}
                  >
                    <Plus size={16} color={t.colors.text} />
                  </Pressable>
                </View>
              </View>
            ) : (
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
            )}
          </View>
        ) : null}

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
            <View style={styles.timeWheels}>
              <NumberStrip values={HOURS} value={hour} onChange={setHour} t={t} label={tr("routines.crear.hora")} />
              <Text style={styles.colon}>:</Text>
              <NumberStrip values={MINUTES} value={minute} onChange={setMinute} t={t} label={tr("routines.crear.min")} />
            </View>
          ) : null}
        </View>

        <View style={styles.field}>
          <View style={styles.label}>
            <Text style={styles.labelText}>{tr("routines.crear.duracion")}</Text>
          </View>
          <View style={styles.chipRow}>
            <Pressable
              style={[styles.chip, durationMin === 0 && styles.chipOn]}
              onPress={() => setDurationMin(0)}
            >
              <Text style={[styles.chipText, durationMin === 0 && styles.chipTextOn]}>
                {tr(isEvent ? "routines.crear.sinDuracionEvento" : "routines.crear.sinDuracion")}
              </Text>
            </Pressable>
            {DURATION_MINS.map((n) => {
              const on = durationMin === n;
              return (
                <Pressable key={n} style={[styles.chip, on && styles.chipOn]} onPress={() => setDurationMin(n)}>
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>
                    {tr("routines.crear.minutos", { count: n })}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {kind === "routine" ? (
          <View style={styles.field}>
            <View style={styles.label}>
              <Calendar size={14} color={t.colors.textFaint} />
              <Text style={styles.labelText}>{tr("routines.crear.dias")}</Text>
            </View>
            <DayPicker value={days} onChange={setDays} />
          </View>
        ) : null}

        {!isEvent ? (
          <Pressable style={styles.moreBtn} onPress={() => setMoreOpen((v) => !v)}>
            <Text style={styles.moreText}>{tr("routines.crear.masOpciones")}</Text>
            <ChevronDown
              size={18}
              color={t.colors.textFaint}
              style={{ transform: [{ rotate: moreOpen ? "180deg" : "0deg" }] }}
            />
          </Pressable>
        ) : null}

        {isEvent || moreOpen ? (
          <>
            {!isEvent && timeMode === "exact" ? (
              <View style={styles.field}>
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
              </View>
            ) : null}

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

            <View style={styles.field}>
              <View style={styles.label}>
                <Text style={styles.labelText}>{tr("routines.crear.tags")}</Text>
              </View>
              <TagPicker
                available={tags}
                selected={selectedTags}
                onChange={setSelectedTags}
                onEditStyle={setStyleTag}
              />
            </View>
          </>
        ) : null}
      </ScrollView>


      <View style={styles.footer}>
        <View style={styles.liveLabel}>
          <Text style={styles.liveLabelText}>
            {isEvent
              ? tr("routines.crear.liveEvento", { fecha: cap(formatToday(dayKeyToDate(eventDate))) })
              : liveLabel(hasTime, kind === "routine" && hasDays, isHabit)}
          </Text>
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.save,
            pressed && text.trim() && !saving && styles.savePressed,
            !text.trim() && styles.saveDisabled,
            !isEvent && endEnabled && timeMode === "exact" && !validEnd && styles.saveDisabled,
          ]}
          disabled={!text.trim() || saving || !!(!isEvent && endEnabled && timeMode === "exact" && !validEnd)}
          onPress={save}
        >
          {saving ? (
            <ActivityIndicator color={t.colors.onAccent} />
          ) : (
            <Text style={styles.saveText}>{editing ? tr("common.guardarCambios") : tr("common.guardar")}</Text>
          )}
        </Pressable>
      </View>
        </>
      )}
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

export const makeStyles = (t: Theme) =>
  StyleSheet.create({
    stepInput: {
      height: 44,
      paddingHorizontal: t.spacing.md,
      marginTop: t.spacing.sm,
      borderRadius: t.radius.md,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      color: t.colors.text,
      fontFamily: brandFonts.body,
      fontSize: t.fontSize.body,
    },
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
    kindHint: {
      fontSize: 13,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
      lineHeight: 18,
      marginTop: 8,
      marginBottom: 4,
    },
    dateRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    dateNav: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    dateLabel: {
      flex: 1,
      fontSize: 15,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
    },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    kindBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 7,
      paddingHorizontal: 11,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: "transparent",
    },
    kindBoxOn: {
      borderColor: t.colors.accent,
      backgroundColor: t.colors.accentSoft,
    },
    kindBoxText: { fontSize: 13, fontFamily: brandFonts.body600, color: t.colors.textSoft },
    kindBoxTextOn: { color: t.colors.accentText, fontFamily: brandFonts.h700 },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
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
    moreBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
      paddingTop: 14,
      marginTop: 14,
    },
    moreText: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      letterSpacing: 0.5,
      color: t.colors.textFaint,
    },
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
