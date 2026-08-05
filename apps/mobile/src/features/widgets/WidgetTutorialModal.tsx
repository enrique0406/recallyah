import { useEffect, useMemo, useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as SecureStore from "expo-secure-store";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Hand, PartyPopper, Search, SquarePlus, X } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { Button } from "../../components/Button";
import { useWidgetTutorial, WIDGET_TUTORIAL_SEEN_KEY } from "./tutorialStore";

const LAGARTO_LISTO = require("../../../assets/motivational/lagarto5.png");

// 4 pasos fijos (mantener presionado → + → buscar → agregar). Ícono +
// claves de traducción: el texto se resuelve adentro de <TutorialBody/>, que
// es quien tiene `tr()`.
const STEPS = [
  { Icon: Hand, titleKey: "widgets.tutorial.paso1Titulo", bodyKey: "widgets.tutorial.paso1Cuerpo" },
  { Icon: SquarePlus, titleKey: "widgets.tutorial.paso2Titulo", bodyKey: "widgets.tutorial.paso2Cuerpo" },
  { Icon: Search, titleKey: "widgets.tutorial.paso3Titulo", bodyKey: "widgets.tutorial.paso3Cuerpo" },
  { Icon: PartyPopper, titleKey: "widgets.tutorial.paso4Titulo", bodyKey: "widgets.tutorial.paso4Cuerpo" },
] as const;

/**
 * Tutorial "cómo agregar el widget", estilo lección de Duolingo: un paso corto
 * a la vez, ícono grande, barra de progreso arriba, transición suave entre
 * pasos. Se monta UNA vez en el layout raíz (junto a AppDialog/ProUpgrade) y
 * se abre con showWidgetTutorial() — sea por el trigger automático (a los 5
 * días de uso) o por la fila de Ajustes.
 *
 * Cierre = "ya lo vio", SIEMPRE (completarlo, saltarlo con la X, o reabrirlo
 * desde Ajustes y cerrarlo): una sola clave, sin importar por dónde entró.
 */
export function WidgetTutorialModal() {
  const { open, hide } = useWidgetTutorial();
  const [step, setStep] = useState(0);

  // Vuelve al paso 1 cada vez que se abre (incluida la reapertura manual
  // desde Ajustes después de ya haberlo terminado una vez).
  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  const close = () => {
    hide();
    void SecureStore.setItemAsync(WIDGET_TUTORIAL_SEEN_KEY, "1").catch(() => {});
  };

  return (
    <Modal
      transparent={false}
      visible={open}
      statusBarTranslucent
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={close}
    >
      <TutorialBody
        step={step}
        onNext={() => setStep((s) => Math.min(s + 1, STEPS.length - 1))}
        onClose={close}
      />
    </Modal>
  );
}

function TutorialBody({
  step,
  onNext,
  onClose,
}: {
  step: number;
  onNext: () => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const reduce = useReducedMotion();

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const opacity = useSharedValue(1);
  const translateX = useSharedValue(0);
  const iconScale = useSharedValue(1);

  // Cada paso entra con un leve desliz + fundido, y el ícono con un "pop" de
  // resorte — el mismo tipo de microinteracción que ya usa AppDialog, aplicado
  // acá a cada paso en vez de a la apertura del diálogo entero.
  useEffect(() => {
    if (reduce) {
      opacity.value = 1;
      translateX.value = 0;
      iconScale.value = 1;
      return;
    }
    opacity.value = 0;
    translateX.value = 16;
    iconScale.value = 0.6;
    opacity.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) });
    translateX.value = withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) });
    iconScale.value = withSpring(1, { damping: 13, stiffness: 180 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const contentStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: translateX.value }],
  }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: iconScale.value }] }));

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={tr("common.cerrar")}
        >
          <X size={22} color={t.colors.textFaint} />
        </Pressable>
        <View style={styles.progressRow}>
          {STEPS.map((_, i) => (
            <View key={i} style={[styles.progressSeg, i <= step && styles.progressSegOn]} />
          ))}
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.body}>
        <Animated.View style={[styles.content, contentStyle]}>
          {isLast ? (
            <Animated.View style={iconStyle}>
              <Image source={LAGARTO_LISTO} style={styles.lagarto} resizeMode="contain" />
            </Animated.View>
          ) : (
            <Animated.View style={[styles.badge, iconStyle]}>
              <current.Icon size={44} color={t.colors.accent} />
            </Animated.View>
          )}
          <Text style={styles.title}>{tr(current.titleKey)}</Text>
          <Text style={styles.desc}>{tr(current.bodyKey)}</Text>
        </Animated.View>
      </View>

      <View style={styles.footer}>
        <Button
          title={isLast ? tr("dialog.entendido") : tr("common.continuar")}
          onPress={isLast ? onClose : onNext}
        />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.md,
      paddingHorizontal: t.spacing.lg,
      paddingTop: t.spacing.md,
    },
    progressRow: { flex: 1, flexDirection: "row", gap: 6 },
    progressSeg: {
      flex: 1,
      height: 6,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surface2,
    },
    progressSegOn: { backgroundColor: t.colors.accent },
    headerSpacer: { width: 22 },

    body: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: t.spacing.xxl },
    content: { alignItems: "center", gap: t.spacing.md },

    badge: {
      width: 96,
      height: 96,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: t.spacing.sm,
    },
    lagarto: { width: 150, height: 150, marginBottom: t.spacing.sm },

    title: {
      fontSize: 22,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      textAlign: "center",
      letterSpacing: t.letterSpacing.tight,
    },
    desc: {
      fontSize: t.fontSize.bodyLg,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
      textAlign: "center",
      lineHeight: 22,
      maxWidth: 300,
    },

    footer: { paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.lg },
  });
