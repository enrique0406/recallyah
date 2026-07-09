import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useTheme, type Theme } from "../theme/useTheme";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Bottom sheet reutilizable (espeja .sheet del web): backdrop que se desvanece +
// hoja que sube desde abajo, esquinas superiores redondeadas, alto máximo. El
// contenido lo maneja el consumidor (scroll/footer propios).
export function BottomSheet({
  visible,
  onClose,
  children,
  heightPct,
  accentBorder,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Si se pasa (0–1), la hoja tiene alto FIJO = fracción de la pantalla (no crece con el contenido). */
  heightPct?: number;
  /** Borde superior de 2.5px en color acento (en vez de la esquina redondeada sola). */
  accentBorder?: boolean;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const fixedH = heightPct ? Math.round(winH * heightPct) : undefined;
  const [mounted, setMounted] = useState(visible);
  const [height, setHeight] = useState(0);
  const progress = useSharedValue(0); // 0 = cerrado, 1 = abierto

  useEffect(() => {
    if (visible) {
      setMounted(true);
      // Spring casi-crítico: sube fluido con deceleración natural, sin rebote
      // (que dejaría un hueco abajo).
      progress.value = withSpring(1, { damping: 30, stiffness: 260, mass: 0.8 });
    } else {
      progress.value = withTiming(0, { duration: 200 }, (finished) => {
        if (finished) runOnJS(setMounted)(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value * 0.45 }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * (height || 800) }],
  }));

  if (!mounted) return null;

  return (
    <Modal transparent visible statusBarTranslucent animationType="none" onRequestClose={onClose}>
      <View style={styles.root}>
        <AnimatedPressable style={[styles.backdrop, backdropStyle]} onPress={onClose} />
        <Animated.View
          style={[
            styles.sheet,
            { paddingBottom: insets.bottom + 16 },
            fixedH ? { height: fixedH } : null,
            accentBorder ? { borderTopWidth: 2.5, borderTopColor: t.colors.accent } : null,
            sheetStyle,
          ]}
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        >
          <View style={styles.grip} />
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, justifyContent: "flex-end" },
    backdrop: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "#000",
    },
    sheet: {
      backgroundColor: t.colors.surfaceModal,
      borderTopLeftRadius: t.radius.lg,
      borderTopRightRadius: t.radius.lg,
      paddingHorizontal: 18,
      paddingTop: 10,
      maxHeight: "92%",
      ...t.shadow.pop,
    },
    grip: {
      width: 42,
      height: 5,
      borderRadius: 999,
      backgroundColor: t.colors.border,
      alignSelf: "center",
      marginBottom: 12,
    },
  });
