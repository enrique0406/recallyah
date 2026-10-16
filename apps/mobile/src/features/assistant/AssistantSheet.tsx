import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ArrowUp, Check, Flag } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { BottomSheet } from "../../shell/BottomSheet";
import { useAuth } from "../../auth/AuthContext";
import { useItemMutations, type NewItemInput } from "../routines/mutations";
import { useStepMutations } from "../routines/steps";
import { countWords, FREE_LIMITS, showPro, usePlan } from "../config/pro";
import {
  extractItems,
  reportExtraction,
  MAX_INPUT_CHARS,
  type ExtractedItem,
} from "./api";
import { useDictation } from "./useDictation";
import { VoiceWave } from "./VoiceWave";

// Lo que la IA acaba de crear. Se guarda para poder MOSTRARLO (antes la hoja se
// cerraba sin enseñar nada) y para poder reportarlo: un reporte sin el input ni
// el output no sirve para nada.
interface Result {
  input: string;
  items: ExtractedItem[];
  dropped: number;
}

function resumen(items: ExtractedItem[], tr: (key: string, opts?: Record<string, unknown>) => string): string {
  const n = items.length;
  const kind = (e: ExtractedItem) => e.kind ?? (e.isHabit ? "habit" : "routine");
  if (items.every((e) => kind(e) === "habit")) return tr("assistant.resumen.habitos", { count: n });
  if (items.every((e) => kind(e) === "routine")) return tr("assistant.resumen.rutinas", { count: n });
  if (items.every((e) => kind(e) === "event")) return tr("assistant.resumen.eventos", { count: n });
  return tr("assistant.resumen.cosas", { count: n });
}

// Saludo rotativo (calca ChatSheet del web): captura, NO conversación.
function pickGreeting(tr: (key: string, opts?: Record<string, unknown>) => string, name?: string): string {
  const n = name?.trim();
  const pool = [
    tr("assistant.saludos.queCreamos"),
    n ? tr("assistant.saludos.decimeConNombre", { name: n }) : tr("assistant.saludos.decimeSinNombre"),
    tr("assistant.saludos.dictaOEscribi"),
    tr("assistant.saludos.captura"),
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

// Asistente IA. Calca el diseño y el flujo del web `ChatSheet`: hoja de alto
// fijo (45%) con borde superior acento, saludo grande centrado, y una pill al
// fondo con [campo · onda de voz · enviar]. Extrae y crea TODOS los items de una
// (sin preview), reusando la misma mutación del resto de la app. El dictado por
// voz (es-ES, 12s) corre sobre el reconocedor nativo del sistema.
export function AssistantSheet({
  visible,
  onClose,
  nextOrder,
  existingTags,
}: {
  visible: boolean;
  onClose: () => void;
  nextOrder: number;
  existingTags: string[];
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();
  const { user } = useAuth();
  const { createItem } = useItemMutations();
  const { remainingItems, aiWordLimit, isPro } = usePlan();
  const { addStep } = useStepMutations(isPro);

  const [input, setInput] = useState("");
  const [greeting, setGreeting] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [reportStep, setReportStep] = useState<"none" | "form" | "sent">("none");
  const [reason, setReason] = useState("");

  const inputRef = useRef<TextInput>(null);
  const proTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDictationError = useCallback((message: string) => setError(message), []);
  const {
    supported: voiceSupported,
    listening,
    secondsLeft,
    stop: stopListening,
    toggle: toggleVoice,
  } = useDictation({
    onText: setInput,
    onError: onDictationError,
    maxChars: MAX_INPUT_CHARS,
  });

  useEffect(() => {
    if (!visible) {
      // Cerrar la hoja mientras dicta no debe dejar el micrófono abierto.
      stopListening();
      return;
    }
    setGreeting(pickGreeting(tr, user?.name ?? undefined));
    setInput("");
    setError(null);
    setBusy(false);
    setResult(null);
    setReportStep("none");
    setReason("");

    // Foco DIFERIDO (en vez de `autoFocus` en el TextInput): esta hoja es de
    // alto FIJO (heightPct), así que en BottomSheet.tsx el teclado se suma al
    // MISMO transform (translateY) que la animación de entrada de la hoja.
    // Con `autoFocus` el teclado se abre apenas monta, en simultáneo con esa
    // animación — dos movimientos compitiendo sobre la misma propiedad, que
    // terminan subiendo la hoja de más y la dejan inestable (cuesta
    // arrastrarla/cerrarla) hasta que ambas terminan de asentarse. Esperar a
    // que la hoja YA esté presentada (el spring de entrada tarda ~300ms) deja
    // que el teclado sea el único que mueva la hoja.
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 350);
    return () => clearTimeout(focusTimer);
  }, [visible, user?.name, stopListening]);

  useEffect(
    () => () => {
      if (proTimerRef.current) clearTimeout(proTimerRef.current);
    },
    [],
  );

  // Un BottomSheet usa un Modal nativo. Abrir Pro mientras el Modal del
  // asistente (y, normalmente, su teclado) sigue visible deja dos ventanas
  // superpuestas y puede bloquear los toques. Cerramos primero y esperamos a
  // que termine su animación de salida (200 ms en BottomSheet).
  const showProAfterClose = (reason: "events" | "ai" | "aiDaily") => {
    Keyboard.dismiss();
    stopListening();
    onClose();
    if (proTimerRef.current) clearTimeout(proTimerRef.current);
    proTimerRef.current = setTimeout(() => {
      proTimerRef.current = null;
      showPro(reason);
    }, 250);
  };

  const canSend = input.trim().length > 0 && !busy;

  const submit = async () => {
    const text = input.trim().slice(0, MAX_INPUT_CHARS);
    if (!text || busy) return;
    stopListening();

    // Los dos topes del plan gratis, ANTES de gastar una llamada a la IA:
    // el largo del pedido y que quede al menos un cupo de item.
    if (countWords(text) > aiWordLimit) {
      setError(tr("assistant.errores.limitePalabras", { aiWordLimit }));
      showProAfterClose("ai");
      return;
    }
    if (remainingItems <= 0) {
      setError(tr("assistant.errores.limiteEventos", { events: FREE_LIMITS.events }));
      showProAfterClose("events");
      return;
    }

    setBusy(true);
    setError(null);

    const res = await extractItems(text, existingTags);
    if (!res.ok || res.items.length === 0) {
      setError(
        (!res.ok && res.message) || tr("assistant.errores.noEntendi"),
      );
      setBusy(false);
      // Se acabaron los pedidos del día (3 en gratis): cerramos este Modal antes
      // de presentar Pro para no dejar dos ventanas nativas superpuestas.
      if (!res.ok && res.quotaExceeded) showProAfterClose("aiDaily");
      return;
    }

    // La IA puede devolver más items de los que entran en el cupo: se crean los
    // que caben y la hoja Pro explica por qué el resto no.
    const fit = res.items.slice(0, remainingItems);
    const dropped = res.items.length - fit.length;

    try {
      for (let i = 0; i < fit.length; i++) {
        const e = fit[i];
        const item: NewItemInput = {
          text: e.text,
          startTime: e.startTime,
          endTime: e.endTime ?? undefined,
          days: e.days && e.days.length ? e.days : undefined,
          isHabit: e.isHabit,
          target: e.isHabit ? e.target : undefined,
          date: e.date,
          order: nextOrder + i,
          archived: false,
        };
        const id = await createItem(item, e.tag ? [e.tag] : []);
        // Rutina con sus mini hábitos (ej. "rutina de pierna: sentadillas 4x12…").
        for (const st of e.steps ?? []) {
          if (!addStep(id, { text: st.text, sets: st.sets, reps: st.reps ?? null, durationSec: st.durationSec ?? null })) break;
        }
      }
    } catch {
      setError(tr("assistant.errores.noPudeCrearTodo"));
      setBusy(false);
      return;
    }

    // Antes esto cerraba la hoja y navegaba de una. Ahora mostramos QUÉ creó la
    // IA: es donde vive el botón de reportar (Play exige poder marcar contenido
    // generado por IA), y de paso el usuario ve el resultado antes de irse.
    setBusy(false);
    setResult({ input: text, items: fit, dropped });
  };

  // Cierra la hoja y lleva al usuario a donde quedó lo que creó la IA.
  const irAlResultado = () => {
    if (!result) return;
    const allHabits = result.items.every((e) => e.isHabit);
    const allEvents = result.items.every((e) => e.kind === "event");
    onClose();
    router.push(allHabits ? "/habitos" : allEvents ? "/calendario" : "/");
    if (result.dropped > 0) {
      if (proTimerRef.current) clearTimeout(proTimerRef.current);
      proTimerRef.current = setTimeout(() => {
        proTimerRef.current = null;
        showPro("events");
      }, 250);
    }
  };

  const enviarReporte = async () => {
    if (!result || busy) return;
    setBusy(true);
    const ok = await reportExtraction(result.input, result.items, reason);
    setBusy(false);
    if (!ok) {
      setError(tr("assistant.errores.noSePudoReportar"));
      return;
    }
    setError(null);
    setReportStep("sent");
  };

  const headline = busy
    ? tr("assistant.creando")
    : listening
      ? tr("assistant.escuchando", { secondsLeft })
      : greeting;

  // --- Resultado: lo que la IA creó, con la vía para reportarlo ---
  if (result) {
    return (
      <BottomSheet visible={visible} onClose={onClose} heightPct={0.45} accentBorder>
        <View style={styles.root}>
          {reportStep === "sent" ? (
            <View style={styles.body}>
              <Text style={styles.doneTitle}>{tr("assistant.reporte.graciasTitulo")}</Text>
              <Text style={styles.doneBody}>{tr("assistant.reporte.graciasCuerpo")}</Text>
            </View>
          ) : reportStep === "form" ? (
            <View style={styles.body}>
              <Text style={styles.doneTitle}>{tr("assistant.reporte.titulo")}</Text>
              <TextInput
                style={styles.reasonField}
                placeholder={tr("assistant.reporte.placeholder")}
                placeholderTextColor={t.colors.textFaint}
                value={reason}
                onChangeText={(v) => setReason(v.slice(0, 500))}
                multiline
                editable={!busy}
              />
            </View>
          ) : (
            <View style={styles.resultBody}>
              <Text style={styles.resultTitle}>{resumen(result.items, tr)}</Text>
              {result.items.slice(0, 4).map((e, i) => (
                <View key={`${e.text}-${i}`} style={styles.resultRow}>
                  <Check size={16} color={t.colors.accentText} strokeWidth={3} />
                  <Text style={styles.resultText} numberOfLines={1}>
                    {e.text}
                  </Text>
                </View>
              ))}
              {result.items.length > 4 ? (
                <Text style={styles.resultMore}>{tr("assistant.resumen.yMas", { count: result.items.length - 4 })}</Text>
              ) : null}
            </View>
          )}

          {error ? (
            <View style={styles.errorPill}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Pressable
            style={styles.primary}
            onPress={reportStep === "form" ? enviarReporte : irAlResultado}
            disabled={busy}
            accessibilityRole="button"
          >
            {busy ? (
              <ActivityIndicator color={t.colors.onAccent} size="small" />
            ) : (
              <Text style={styles.primaryText}>
                {reportStep === "form" ? tr("assistant.reporte.enviar") : tr("assistant.verLoQueCree")}
              </Text>
            )}
          </Pressable>

          {reportStep === "none" ? (
            <Pressable
              style={styles.reportRow}
              onPress={() => setReportStep("form")}
              accessibilityRole="button"
            >
              <Flag size={14} color={t.colors.textFaint} />
              <Text style={styles.reportText}>{tr("assistant.reporte.titulo")}</Text>
            </Pressable>
          ) : reportStep === "form" ? (
            <Pressable
              style={styles.reportRow}
              onPress={() => {
                setReportStep("none");
                setError(null);
              }}
              accessibilityRole="button"
            >
              <Text style={styles.reportText}>{tr("common.cancelar")}</Text>
            </Pressable>
          ) : null}
        </View>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} heightPct={0.45} accentBorder>
      <View style={styles.root}>
        {/* Saludo grande centrado en el medio */}
        <View style={styles.body}>
          <Text style={styles.greeting}>{headline}</Text>
        </View>

        {error ? (
          <View style={styles.errorPill}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* Barra de input = una sola pill: [campo · onda · enviar] */}
        <View style={styles.inputPill}>
          <TextInput
            ref={inputRef}
            style={styles.field}
            placeholder={listening ? tr("assistant.escuchandoPlaceholder") : tr("assistant.inputPlaceholder")}
            placeholderTextColor={t.colors.textFaint}
            value={input}
            onChangeText={(v) => setInput(v.slice(0, MAX_INPUT_CHARS))}
            editable={!busy}
            returnKeyType="send"
            onSubmitEditing={submit}
          />
          {voiceSupported ? (
            <Pressable
              style={styles.wave}
              onPress={toggleVoice}
              disabled={busy}
              accessibilityLabel={listening ? tr("assistant.detenerDictado") : tr("assistant.dictarPorVoz")}
              accessibilityState={{ selected: listening }}
              hitSlop={6}
            >
              <VoiceWave recording={listening} />
            </Pressable>
          ) : null}
          <Pressable
            style={[styles.send, !canSend && styles.sendDisabled]}
            disabled={!canSend}
            onPress={submit}
            accessibilityLabel={tr("tabs.rutinas.crear")}
          >
            {busy ? (
              <ActivityIndicator color={t.colors.onAccent} size="small" />
            ) : (
              <ArrowUp size={20} color={t.colors.onAccent} strokeWidth={2.5} />
            )}
          </Pressable>
        </View>
      </View>
    </BottomSheet>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1 },
    body: { flex: 1, alignItems: "center", justifyContent: "center", padding: 16 },
    greeting: {
      fontSize: 30,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
      textAlign: "center",
      lineHeight: 38,
    },
    resultBody: { flex: 1, justifyContent: "center", padding: 16, gap: 8 },
    resultTitle: {
      fontSize: 24,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
      marginBottom: 4,
    },
    resultRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    resultText: {
      flex: 1,
      fontSize: 15,
      fontFamily: brandFonts.body500,
      color: t.colors.textSoft,
    },
    resultMore: {
      fontSize: 13,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      marginLeft: 24,
    },
    doneTitle: {
      fontSize: 22,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
      textAlign: "center",
      marginBottom: 8,
    },
    doneBody: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
      textAlign: "center",
      lineHeight: 21,
    },
    reasonField: {
      alignSelf: "stretch",
      minHeight: 80,
      maxHeight: 120,
      backgroundColor: t.colors.surface2,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      padding: 12,
      fontSize: 15,
      fontFamily: brandFonts.body,
      color: t.colors.text,
      textAlignVertical: "top",
    },
    primary: {
      alignSelf: "stretch",
      height: 50,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.accent,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.accentDeep,
      alignItems: "center",
      justifyContent: "center",
    },
    primaryText: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h700,
      color: t.colors.onAccent,
    },
    reportRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 12,
    },
    reportText: {
      fontSize: 13,
      fontFamily: brandFonts.body600,
      color: t.colors.textFaint,
    },
    errorPill: {
      alignSelf: "center",
      backgroundColor: t.colors.dangerSoft,
      borderRadius: t.radius.md,
      paddingVertical: 8,
      paddingHorizontal: 14,
      marginBottom: 8,
    },
    errorText: {
      fontSize: 13,
      fontFamily: brandFonts.body600,
      color: t.colors.dangerText,
      textAlign: "center",
    },
    inputPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: t.colors.surface2,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.pill,
      paddingLeft: 14,
      paddingRight: 6,
      paddingVertical: 6,
    },
    field: {
      flex: 1,
      minWidth: 0,
      fontSize: 15,
      fontFamily: brandFonts.body,
      color: t.colors.text,
      paddingVertical: 6,
    },
    wave: {
      alignItems: "center",
      justifyContent: "center",
      width: 38,
      height: 38,
    },
    send: {
      width: 38,
      height: 38,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    sendDisabled: { opacity: 0.4 },
  });
