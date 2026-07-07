import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Pin, Trash2 } from "lucide-react-native";
import type { Note } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { derivePreview, deriveTitle, noteColor, relTime, tagsOf } from "../../domain/notes";

const THRESHOLD = 96;

// Fila de nota: dot de color + título/preview/tags + tiempo. Swipe a la
// izquierda para borrar (fondo rojo), tap para abrir.
export function NoteRow({
  nota,
  onOpen,
  onDelete,
}: {
  nota: Note;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const tx = useSharedValue(0);
  const tags = tagsOf(nota);

  const pan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      tx.value = Math.min(0, e.translationX);
    })
    .onEnd(() => {
      if (tx.value <= -THRESHOLD) {
        tx.value = withTiming(-600, { duration: 160 }, (done) => {
          if (done) runOnJS(onDelete)();
        });
      } else {
        tx.value = withSpring(0, { damping: 30, stiffness: 260 });
      }
    });

  const fgStyle = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }] }));

  return (
    <View style={styles.wrap}>
      <View style={styles.bg}>
        <Trash2 size={20} color="#fff" />
        <Text style={styles.bgText}>Borrar</Text>
      </View>
      <GestureDetector gesture={pan}>
        <Animated.View style={fgStyle}>
          <Pressable onPress={onOpen} style={styles.row}>
            <View style={[styles.dot, { backgroundColor: noteColor(nota.id) }]} />
            <View style={styles.body}>
              <Text style={styles.title} numberOfLines={1}>
                {deriveTitle(nota.body)}
              </Text>
              <Text style={styles.preview} numberOfLines={1}>
                {derivePreview(nota.body)}
              </Text>
              {tags.length > 0 && (
                <View style={styles.tags}>
                  {tags.slice(0, 3).map((tg) => (
                    <Text key={tg} style={styles.tag}>
                      #{tg}
                    </Text>
                  ))}
                </View>
              )}
            </View>
            <View style={styles.right}>
              {nota.pinned && <Pin size={13} color={t.colors.accent} fill={t.colors.accent} />}
              <Text style={styles.time}>{relTime(nota.updatedAt)}</Text>
            </View>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { position: "relative", borderRadius: t.radius.lg, overflow: "hidden" },
    bg: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: "#ef4444",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: 6,
      paddingRight: t.spacing.lg,
    },
    bgText: { fontSize: t.fontSize.card, fontFamily: brandFonts.h700, color: "#fff" },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.md,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.lg,
      paddingVertical: t.spacing.md,
      paddingHorizontal: t.spacing.md,
    },
    dot: { width: 12, height: 12, borderRadius: t.radius.full },
    body: { flex: 1, gap: 2 },
    title: { fontSize: t.fontSize.card, fontFamily: brandFonts.h700, color: t.colors.text },
    preview: { fontSize: t.fontSize.small, fontFamily: brandFonts.body, color: t.colors.textSoft },
    tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
    tag: { fontSize: t.fontSize.meta, fontFamily: brandFonts.body600, color: t.colors.accent },
    right: { alignItems: "flex-end", gap: 4 },
    time: { fontSize: t.fontSize.meta, fontFamily: brandFonts.body, color: t.colors.textSoft },
  });
