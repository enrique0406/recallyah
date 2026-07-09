import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ArrowUp } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { BottomSheet } from "../../shell/BottomSheet";
import { useAuth } from "../../auth/AuthContext";
import { useItemMutations, type NewItemInput } from "../routines/mutations";
import { extractItems, MAX_INPUT_CHARS } from "./api";

// Alturas de las 5 barras de la onda de audio (px), igual que el web (.chat-wave).
const WAVE_BARS = [6, 12, 9, 14, 8];

// Saludo rotativo (calca ChatSheet del web): captura, NO conversación.
function pickGreeting(name?: string): string {
  const n = name?.trim();
  const pool = [
    "¿Qué hábito o rutina creamos?",
    n ? `Decime qué organizar, ${n}` : "Decime qué organizar y lo creo",
    "Dictá o escribí y lo agrego",
    "Capturá un hábito por voz o texto",
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

// Asistente IA (fase 1, texto). Calca el diseño y el flujo del web `ChatSheet`:
// hoja de alto fijo (45%) con borde superior acento, saludo grande centrado, y
// una pill al fondo con [campo · onda de voz · enviar]. Extrae y crea TODOS los
// items de una (sin preview), reusando la misma mutación del resto de la app. La
// onda de voz está de diseño; el dictado real es fase 2 (RN no tiene SR nativo).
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
  const styles = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();
  const { user } = useAuth();
  const { createItem } = useItemMutations();

  const [input, setInput] = useState("");
  const [greeting, setGreeting] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setGreeting(pickGreeting(user?.name ?? undefined));
    setInput("");
    setError(null);
    setBusy(false);
  }, [visible, user?.name]);

  const canSend = input.trim().length > 0 && !busy;

  const submit = async () => {
    const text = input.trim().slice(0, MAX_INPUT_CHARS);
    if (!text || busy) return;
    setBusy(true);
    setError(null);

    const res = await extractItems(text, existingTags);
    if (!res.ok || res.items.length === 0) {
      setError(
        (!res.ok && res.message) || "No entendí el pedido, probá de otra forma.",
      );
      setBusy(false);
      return;
    }

    try {
      for (let i = 0; i < res.items.length; i++) {
        const e = res.items[i];
        const item: NewItemInput = {
          text: e.text,
          startTime: e.startTime,
          endTime: e.endTime ?? undefined,
          days: e.days && e.days.length ? e.days : undefined,
          isHabit: e.isHabit,
          target: e.isHabit ? e.target : undefined,
          order: nextOrder + i,
          archived: false,
        };
        await createItem(item, e.tag ? [e.tag] : []);
      }
    } catch {
      setError("No pude crear todo. Reintentá.");
      setBusy(false);
      return;
    }

    const allHabits = res.items.every((e) => e.isHabit);
    onClose();
    router.push(allHabits ? "/habitos" : "/");
  };

  // Fase 2: dictado por voz (expo-speech-recognition). Por ahora, el diseño de la
  // onda está pero avisa que llega pronto.
  const onVoice = () =>
    Alert.alert("Dictado por voz", "El dictado por voz llega pronto. Por ahora escribí tu pedido 🙌");

  const headline = busy ? "Creando…" : greeting;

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
            style={styles.field}
            placeholder="Decí qué hábito o rutina crear…"
            placeholderTextColor={t.colors.textFaint}
            value={input}
            onChangeText={(v) => setInput(v.slice(0, MAX_INPUT_CHARS))}
            editable={!busy}
            autoFocus
            returnKeyType="send"
            onSubmitEditing={submit}
          />
          <Pressable
            style={styles.wave}
            onPress={onVoice}
            accessibilityLabel="Dictar por voz"
            hitSlop={6}
          >
            {WAVE_BARS.map((h, i) => (
              <View key={i} style={[styles.waveBar, { height: h }]} />
            ))}
          </Pressable>
          <Pressable
            style={[styles.send, !canSend && styles.sendDisabled]}
            disabled={!canSend}
            onPress={submit}
            accessibilityLabel="Crear"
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
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 2.5,
      width: 38,
      height: 38,
    },
    waveBar: {
      width: 3,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.textSoft,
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
