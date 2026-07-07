import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  darkEditorTheme,
  defaultEditorTheme,
  RichText,
  Toolbar,
  useBridgeState,
  useEditorBridge,
  useEditorContent,
} from "@10play/tentap-editor";
import { ArrowLeft, Check, Pin, Trash2 } from "lucide-react-native";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { useNotes } from "../../src/features/notes/useNotes";
import { useNoteMutations } from "../../src/features/notes/mutations";
import { noteColor, relTime } from "../../src/domain/notes";

// Editor de nota con rich-text (tentap = TipTap para RN, igual motor que el
// web). Body en HTML. Barra de formato (negrita/itálica/listas/deshacer…) sobre
// el teclado + botón Listo (✓). La etiqueta va arriba porque el toolbar ocupa
// el fondo.
export default function NoteDetailScreen() {
  const t = useTheme();
  const styles = makeStyles(t);
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { notes } = useNotes();
  const { updateNote, deleteNote, togglePin } = useNoteMutations();

  const note = notes.find((n) => n.id === id);

  const initial = useRef(note?.body ?? "");
  const editor = useEditorBridge({
    autofocus: !note?.body,
    avoidIosKeyboard: true,
    initialContent: initial.current,
    theme: t.scheme === "dark" ? darkEditorTheme : defaultEditorTheme,
  });
  const html = useEditorContent(editor, { type: "html", debounceInterval: 500 });
  const { isFocused } = useBridgeState(editor);

  const [tag, setTag] = useState(note?.tag ?? "");
  const tagTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (html == null || !id || html === initial.current) return;
    updateNote(id, { body: html });
  }, [html]); // eslint-disable-line react-hooks/exhaustive-deps

  const onTag = (v: string) => {
    setTag(v);
    if (!id) return;
    if (tagTimer.current) clearTimeout(tagTimer.current);
    const clean = v.replace(/^#/, "").trim() || undefined;
    tagTimer.current = setTimeout(() => updateNote(id, { tag: clean }), 500);
  };

  if (!note) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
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
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={[styles.accent, { backgroundColor: noteColor(note.id) }]} />
      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.iconBtn} accessibilityLabel="Volver">
          <ArrowLeft size={22} color={t.colors.text} />
        </Pressable>
        <Text style={styles.date}>{relTime(note.updatedAt)}</Text>
        <View style={styles.barRight}>
          {isFocused && (
            <Pressable onPress={() => editor.blur()} hitSlop={8} style={styles.doneBtn} accessibilityLabel="Listo">
              <Check size={18} color={t.colors.onAccent} />
            </Pressable>
          )}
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

      <View style={styles.tagBar}>
        <Text style={styles.tagHash}>#</Text>
        <TextInput
          style={styles.tag}
          value={tag.replace(/^#/, "")}
          onChangeText={onTag}
          placeholder="etiqueta"
          placeholderTextColor={t.colors.textSoft}
          autoCapitalize="none"
        />
      </View>

      <RichText editor={editor} style={styles.rich} />

      {isFocused && (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.toolbarWrap}
        >
          <Toolbar editor={editor} />
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    accent: { height: 4, width: "100%" },
    bar: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.sm,
      paddingHorizontal: t.spacing.md,
      paddingVertical: t.spacing.sm,
    },
    iconBtn: { width: 38, height: 38, borderRadius: t.radius.full, alignItems: "center", justifyContent: "center" },
    doneBtn: {
      width: 34,
      height: 34,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    date: { flex: 1, fontSize: t.fontSize.small, fontFamily: brandFonts.body, color: t.colors.textSoft },
    barRight: { flexDirection: "row", alignItems: "center", gap: t.spacing.xs },
    tagBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      borderBottomWidth: 1,
      borderBottomColor: t.colors.border,
      paddingHorizontal: t.spacing.lg,
      paddingBottom: t.spacing.sm,
    },
    tagHash: { fontSize: t.fontSize.body, fontFamily: brandFonts.h700, color: t.colors.accent },
    tag: {
      flex: 1,
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body600,
      color: t.colors.accent,
      paddingVertical: 4,
    },
    rich: { flex: 1, backgroundColor: t.colors.bg },
    toolbarWrap: { position: "absolute", left: 0, right: 0, bottom: 0 },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    gone: { fontSize: t.fontSize.body, fontFamily: brandFonts.body, color: t.colors.textSoft },
  });
