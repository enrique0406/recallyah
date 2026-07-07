import { useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Pin, Trash2 } from "lucide-react-native";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { useNotes } from "../../src/features/notes/useNotes";
import { useNoteMutations } from "../../src/features/notes/mutations";
import { bodyToText, noteColor, relTime } from "../../src/domain/notes";

// Editor de nota (texto plano, v1). El body puede venir en HTML (web/TipTap):
// se muestra como texto. Guarda con debounce y hace flush al salir.
export default function NoteDetailScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { notes } = useNotes();
  const { updateNote, deleteNote, togglePin } = useNoteMutations();

  const note = notes.find((n) => n.id === id);

  const [body, setBody] = useState(() => (note ? bodyToText(note.body) : ""));
  const [tag, setTag] = useState(note?.tag ?? "");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false); // solo guarda si hubo cambios reales
  const latest = useRef({ body, tag });
  latest.current = { body, tag };

  const flush = () => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    if (!id || !dirty.current) return; // abrir y salir no debe bumpear la fecha
    dirty.current = false;
    updateNote(id, {
      body: latest.current.body,
      tag: latest.current.tag.replace(/^#/, "").trim() || undefined,
    });
  };
  const schedule = () => {
    dirty.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, 600);
  };
  // Flush al desmontar (por si quedó un cambio pendiente).
  useEffect(() => () => flush(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const goBack = () => {
    flush();
    router.back();
  };

  if (!note) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.bar}>
          <Pressable onPress={() => router.back()} hitSlop={8} style={styles.iconBtn}>
            <ArrowLeft size={22} color={t.colors.text} />
          </Pressable>
        </View>
        <View style={styles.center}>
          <Text style={styles.gone}>Esta nota ya no existe.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={[styles.accent, { backgroundColor: noteColor(note.id) }]} />
      <View style={styles.bar}>
        <Pressable onPress={goBack} hitSlop={8} style={styles.iconBtn} accessibilityLabel="Volver">
          <ArrowLeft size={22} color={t.colors.text} />
        </Pressable>
        <Text style={styles.date}>{relTime(note.updatedAt)}</Text>
        <View style={styles.barRight}>
          <Pressable onPress={() => togglePin(note.id)} hitSlop={8} style={styles.iconBtn} accessibilityLabel="Fijar">
            <Pin
              size={20}
              color={note.pinned ? t.colors.accent : t.colors.textSoft}
              fill={note.pinned ? t.colors.accent : "transparent"}
            />
          </Pressable>
          <Pressable
            onPress={() => {
              deleteNote(note.id);
              router.back();
            }}
            hitSlop={8}
            style={styles.iconBtn}
            accessibilityLabel="Borrar"
          >
            <Trash2 size={20} color="#ef4444" />
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <TextInput
          style={styles.body}
          value={body}
          onChangeText={(v) => {
            setBody(v);
            schedule();
          }}
          placeholder="Escribí…"
          placeholderTextColor={t.colors.textSoft}
          multiline
          autoFocus={!note.body}
          textAlignVertical="top"
        />
        <View style={styles.tagBar}>
          <Text style={styles.tagHash}>#</Text>
          <TextInput
            style={styles.tag}
            value={tag.replace(/^#/, "")}
            onChangeText={(v) => {
              setTag(v.replace(/^#/, ""));
              schedule();
            }}
            placeholder="etiqueta"
            placeholderTextColor={t.colors.textSoft}
            autoCapitalize="none"
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    flex: { flex: 1 },
    accent: { height: 4, width: "100%" },
    bar: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.sm,
      paddingHorizontal: t.spacing.md,
      paddingVertical: t.spacing.sm,
    },
    iconBtn: { width: 38, height: 38, borderRadius: t.radius.full, alignItems: "center", justifyContent: "center" },
    date: { flex: 1, fontSize: t.fontSize.small, fontFamily: brandFonts.body, color: t.colors.textSoft },
    barRight: { flexDirection: "row", alignItems: "center", gap: t.spacing.xs },
    body: {
      flex: 1,
      fontSize: t.fontSize.bodyLg,
      fontFamily: brandFonts.body,
      color: t.colors.text,
      lineHeight: 24,
      paddingHorizontal: t.spacing.lg,
      paddingTop: t.spacing.sm,
      textAlignVertical: "top",
    },
    tagBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
      paddingHorizontal: t.spacing.lg,
      paddingVertical: t.spacing.sm,
    },
    tagHash: { fontSize: t.fontSize.body, fontFamily: brandFonts.h700, color: t.colors.accent },
    tag: {
      flex: 1,
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body600,
      color: t.colors.accent,
      paddingVertical: 4,
    },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    gone: { fontSize: t.fontSize.body, fontFamily: brandFonts.body, color: t.colors.textSoft },
  });
