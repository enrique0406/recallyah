import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  CoreBridge,
  darkEditorCss,
  darkEditorTheme,
  RichText,
  TenTapStartKit,
  useBridgeState,
  useEditorBridge,
  useEditorContent,
} from "@10play/tentap-editor";
import {
  ArrowLeft,
  Bold,
  Check,
  Heading1,
  Highlighter,
  Italic,
  List,
  Pin,
  Trash2,
  Underline,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { EDITOR_FONT_CSS } from "../../src/theme/editorFonts";
import { useNotes } from "../../src/features/notes/useNotes";
import { useNoteMutations } from "../../src/features/notes/mutations";
import { noteColor, relTime } from "../../src/domain/notes";

// Editor de nota con rich-text (tentap = TipTap para RN, igual motor que el
// web). Body en HTML. Barra de formato pegada al teclado (KeyboardStickyView,
// vía react-native-keyboard-controller) + botón Listo (✓). Tema oscuro (CSS
// del editor + tema del toolbar). La etiqueta va arriba (el toolbar ocupa el
// fondo).
// Mismos colores de texto que el editor web (paridad TipTap).
const TEXT_COLORS = ["#ef4444", "#22c55e", "#3b82f6", "#eab308", "#7c3aed"];

// Resaltado (<mark>) legible, paridad con la web (fondo amarillo + texto oscuro).
const MARK_CSS = `
  mark {
    background-color: #facc15 !important;
    color: #1c1917 !important;
    -webkit-text-fill-color: #1c1917 !important;
    border-radius: 0.2rem;
    padding: 0 0.1rem;
  }`;

// CSS del editor según el esquema: en oscuro reusa el darkEditorCss de tentap;
// en claro forzamos el fondo BEIGE del tema (no blanco) y el texto tinta. El
// `* { background-color }` solo pisa fondos, no los colores de texto del usuario.
function editorCssFor(bg: string, fg: string, dark: boolean): string {
  const light = `* { background-color: ${bg} !important; }
    .ProseMirror { color: ${fg}; caret-color: ${fg}; }`;
  return `${dark ? darkEditorCss : light}${MARK_CSS}${EDITOR_FONT_CSS}`;
}

export default function NoteDetailScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = makeStyles(t);
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { notes } = useNotes();
  const { updateNote, deleteNote, togglePin } = useNoteMutations();

  const note = notes.find((n) => n.id === id);

  const initial = useRef(note?.body ?? "");
  // Tema/CSS del editor fijados al montar según el esquema actual (beige en claro).
  const isDark = useRef(t.scheme === "dark").current;
  const editorCss = useRef(editorCssFor(t.colors.bg, t.colors.text, isDark)).current;
  const editor = useEditorBridge({
    autofocus: !note?.body,
    avoidIosKeyboard: true,
    initialContent: initial.current,
    theme: isDark ? darkEditorTheme : undefined,
    bridgeExtensions: [...TenTapStartKit, CoreBridge.configureCSS(editorCss)],
  });
  const html = useEditorContent(editor, { type: "html", debounceInterval: 500 });
  const editorState = useBridgeState(editor);
  const { isFocused } = editorState;

  const [tag, setTag] = useState(note?.tag ?? "");
  const tagTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // SEGURIDAD: solo guardar el body después de que el usuario haya enfocado el
  // editor (edición real). Evita que un fallo de carga de tentap (que muestra
  // vacío) auto-guarde HTML vacío y BORRE la nota.
  const hasEdited = useRef(false);
  useEffect(() => {
    if (isFocused) hasEdited.current = true;
  }, [isFocused]);

  useEffect(() => {
    if (!hasEdited.current || html == null || !id || html === initial.current) return;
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
          <Text style={styles.gone}>{tr("tabs.nota.noExiste")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={[styles.accent, { backgroundColor: noteColor(note.id) }]} />
      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.iconBtn} accessibilityLabel={tr("common.volver")}>
          <ArrowLeft size={22} color={t.colors.text} />
        </Pressable>
        <Text style={styles.date}>{relTime(note.updatedAt)}</Text>
        <View style={styles.barRight}>
          {isFocused && (
            <Pressable onPress={() => editor.blur()} hitSlop={8} style={styles.doneBtn} accessibilityLabel={tr("common.listo")}>
              <Check size={18} color={t.colors.onAccent} />
            </Pressable>
          )}
          <Pressable onPress={() => togglePin(note.id)} hitSlop={8} style={styles.iconBtn} accessibilityLabel={tr("tabs.nota.fijar")}>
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
            accessibilityLabel={tr("common.borrar")}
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
          placeholder={tr("tabs.nota.etiqueta")}
          placeholderTextColor={t.colors.textSoft}
          autoCapitalize="none"
        />
      </View>

      <RichText editor={editor} style={styles.rich} />

      {/* hidden={!isFocused} saltea el cálculo interno de tentap (isKeyboardUp
          vía Keyboard de RN, que NO detecta el teclado del WebView). Y el
          KeyboardAvoidingView de keyboard-controller RESERVA espacio (padding)
          en vez de superponer: así el WebView de RichText se achica y la barra
          queda a la vista sobre el teclado (con overlay, el WebView la tapaba). */}
      {/* Toolbar de formato propio (paridad con la web/TipTap). El <Toolbar>
          interno de tentap se renderiza vacío en esta config, así que armamos
          uno cableado directo al bridge. Solo se monta al enfocar; el
          KeyboardAvoidingView (padding) reserva espacio y lo deja sobre el
          teclado (con overlay el WebView lo tapaba). */}
      {/* KeyboardAvoidingView SIEMPRE montado para que trackee el teclado desde
          el arranque (si se monta condicionalmente se pierde el evento y no
          reserva espacio → la barra queda detrás del teclado). Solo el
          contenido se condiciona al foco. */}
      <KeyboardAvoidingView behavior="padding">
        {isFocused && (
          <ScrollView
            horizontal
            keyboardShouldPersistTaps="always"
            showsHorizontalScrollIndicator={false}
            style={styles.toolbar}
            contentContainerStyle={styles.toolbarRow}
          >
            <Pressable style={styles.toolBtn} onPress={() => editor.toggleHeading(1)} accessibilityLabel={tr("tabs.nota.formato.titulo")}>
              <Heading1 size={21} color={editorState.headingLevel === 1 ? t.colors.accent : t.colors.text} />
            </Pressable>
            <Pressable style={styles.toolBtn} onPress={() => editor.toggleBold()} accessibilityLabel={tr("tabs.nota.formato.negrita")}>
              <Bold size={20} color={editorState.isBoldActive ? t.colors.accent : t.colors.text} />
            </Pressable>
            <Pressable style={styles.toolBtn} onPress={() => editor.toggleItalic()} accessibilityLabel={tr("tabs.nota.formato.cursiva")}>
              <Italic size={20} color={editorState.isItalicActive ? t.colors.accent : t.colors.text} />
            </Pressable>
            <Pressable style={styles.toolBtn} onPress={() => editor.toggleUnderline()} accessibilityLabel={tr("tabs.nota.formato.subrayado")}>
              <Underline size={20} color={editorState.isUnderlineActive ? t.colors.accent : t.colors.text} />
            </Pressable>
            <Pressable style={styles.toolBtn} onPress={() => editor.toggleBulletList()} accessibilityLabel={tr("tabs.nota.formato.lista")}>
              <List size={20} color={editorState.isBulletListActive ? t.colors.accent : t.colors.text} />
            </Pressable>
            <Pressable style={styles.toolBtn} onPress={() => editor.toggleHighlight("#facc15")} accessibilityLabel={tr("tabs.nota.formato.resaltado")}>
              <Highlighter size={20} color={t.colors.text} />
            </Pressable>
            <View style={styles.toolSep} />
            {TEXT_COLORS.map((c) => (
              <Pressable
                key={c}
                style={[styles.colorSwatch, { backgroundColor: c }, editorState.activeColor === c && styles.colorSwatchOn]}
                onPress={() => editor.setColor(c)}
                accessibilityLabel={tr("tabs.nota.formato.color", { color: c })}
              />
            ))}
            <Pressable style={styles.colorReset} onPress={() => editor.unsetColor()} accessibilityLabel={tr("tabs.nota.formato.quitarColor")}>
              <Text style={styles.colorResetTxt}>A</Text>
            </Pressable>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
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
    toolbar: {
      maxHeight: 56,
      backgroundColor: t.colors.bg,
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
    },
    toolbarRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.xs,
      paddingHorizontal: t.spacing.md,
      paddingVertical: t.spacing.sm,
    },
    toolBtn: { width: 40, height: 40, borderRadius: t.radius.full, alignItems: "center", justifyContent: "center" },
    toolSep: { width: 1, height: 24, backgroundColor: t.colors.border, marginHorizontal: t.spacing.xs },
    colorSwatch: { width: 26, height: 26, borderRadius: t.radius.full, borderWidth: 2, borderColor: "transparent" },
    colorSwatchOn: { borderColor: t.colors.text },
    colorReset: {
      width: 34,
      height: 34,
      borderRadius: t.radius.full,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    colorResetTxt: { fontFamily: brandFonts.h700, fontSize: t.fontSize.body, color: t.colors.text },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    gone: { fontSize: t.fontSize.body, fontFamily: brandFonts.body, color: t.colors.textSoft },
  });
