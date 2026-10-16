import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import * as SecureStore from "expo-secure-store";
import { Check } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";

const SEEN_KEY = "recallyah.tutorial-gestos-visto";

// Mini tutorial de primera vez (solo en Rutinas, spec 2.2): una tarjeta de ejemplo
// se mueve SOLA y enseña los gestos que ya existen: deslizar a la derecha = listo,
// a la izquierda = pausar, mantener presionado = editar, archivar o borrar. Se ve
// una sola vez (indicador en SecureStore, como el tutorial del widget).
export function GestureTutorial({ ready }: { ready: boolean }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [open, setOpen] = useState(false);
  const x = useSharedValue(0);

  useEffect(() => {
    if (!ready) return;
    let live = true;
    void SecureStore.getItemAsync(SEEN_KEY)
      .then((v) => {
        if (live && v !== "1") setOpen(true);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ready]);

  useEffect(() => {
    if (!open) return;
    const ease = Easing.inOut(Easing.cubic);
    x.value = withRepeat(
      withSequence(
        withDelay(400, withTiming(90, { duration: 600, easing: ease })),
        withTiming(0, { duration: 500, easing: ease }),
        withDelay(300, withTiming(-90, { duration: 600, easing: ease })),
        withTiming(0, { duration: 500, easing: ease }),
      ),
      -1,
    );
  }, [open, x]);

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const close = () => {
    setOpen(false);
    void SecureStore.setItemAsync(SEEN_KEY, "1").catch(() => undefined);
  };

  if (!open) return null;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={styles.panel}>
          <Text style={styles.title}>{tr("rutina.tutorial.titulo")}</Text>
          <View style={styles.stage}>
            <View style={[styles.bg, { backgroundColor: t.colors.done }]}>
              <Text style={styles.bgText}>{tr("rutina.tutorial.listo")}</Text>
            </View>
            <View style={[styles.bg, styles.bgRight, { backgroundColor: t.colors.textFaint }]}>
              <Text style={styles.bgText}>{tr("rutina.tutorial.pausar")}</Text>
            </View>
            <Animated.View style={[styles.card, cardStyle]}>
              <View style={styles.check} />
              <Text style={styles.cardText}>{tr("rutina.tutorial.ejemplo")}</Text>
            </Animated.View>
          </View>
          {(["paso1", "paso2", "paso3"] as const).map((k) => (
            <Text key={k} style={styles.step}>
              • {tr(`rutina.tutorial.${k}`)}
            </Text>
          ))}
          <Pressable style={styles.ok} onPress={close}>
            <Check size={16} color={t.colors.onAccent} />
            <Text style={styles.okText}>{tr("dialog.entendido")}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", padding: 24 },
    panel: { backgroundColor: t.colors.bg, borderRadius: t.radius.lg, padding: 20, gap: 10 },
    title: { fontFamily: brandFonts.h800, fontSize: 20, color: t.colors.text, textAlign: "center" },
    stage: { height: 64, justifyContent: "center", marginVertical: 8 },
    bg: {
      position: "absolute", top: 0, right: 0, bottom: 0, left: 0,
      borderRadius: t.radius.md,
      justifyContent: "center",
      paddingHorizontal: 16,
    },
    bgRight: { alignItems: "flex-end" },
    bgText: { color: "#fff", fontFamily: brandFonts.h700 },
    card: {
      height: 64,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      borderRadius: t.radius.md,
      borderWidth: 1,
      borderBottomWidth: 3,
      borderColor: t.colors.border,
      borderBottomColor: t.colors.cardLip,
      backgroundColor: t.colors.surface,
    },
    check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: t.colors.border },
    cardText: { fontFamily: brandFonts.h700, fontSize: t.fontSize.card, color: t.colors.text },
    step: { fontFamily: brandFonts.body, fontSize: 14, color: t.colors.textSoft },
    ok: {
      marginTop: 8,
      height: 48,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.accent,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    okText: { color: t.colors.onAccent, fontFamily: brandFonts.h700, fontSize: 16 },
  });
