import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  KeyboardProvider,
  useKeyboardState,
  useReanimatedKeyboardAnimation,
} from "react-native-keyboard-controller";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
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
  const [mounted, setMounted] = useState(visible);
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

  if (!mounted) return null;

  return (
    <Modal transparent visible statusBarTranslucent animationType="none" onRequestClose={onClose}>
      {/* En Android un Modal es una VENTANA aparte (un Dialog): ni el
          `adjustResize` de MainActivity ni el KeyboardProvider de la raíz
          llegan hasta acá, así que sin este provider propio el teclado tapa
          los inputs de la hoja. `statusBarTranslucent` tiene que coincidir con
          el del Modal para que la altura del teclado se mida bien. */}
      <KeyboardProvider statusBarTranslucent>
        <Surface
          onClose={onClose}
          heightPct={heightPct}
          accentBorder={accentBorder}
          progress={progress}
        >
          {children}
        </Surface>
      </KeyboardProvider>
    </Modal>
  );
}

// Vive dentro del KeyboardProvider del Modal: solo acá `useKeyboardState` lee
// la ventana correcta.
function Surface({
  onClose,
  children,
  heightPct,
  accentBorder,
  progress,
}: {
  onClose: () => void;
  children: ReactNode;
  heightPct?: number;
  accentBorder?: boolean;
  progress: SharedValue<number>;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const fixedH = heightPct ? Math.round(winH * heightPct) : undefined;
  const [height, setHeight] = useState(0);

  // Con el teclado arriba sobra el inset de la barra de gestos: la hoja ya está
  // por encima del teclado y el inset quedaría como un hueco muerto.
  const keyboardVisible = useKeyboardState((s) => s.isVisible);

  // `height` ya viene negativo cuando el teclado se abre.
  const keyboard = useReanimatedKeyboardAnimation();

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value * 0.45 }));

  // Las hojas de alto FIJO se suben enteras: encogerlas rompería su diseño (el
  // asistente reserva 45% de pantalla). Las de alto automático NO se pueden
  // subir —su borde superior se saldría de la pantalla, llevándose el input—,
  // así que se les recorta el alto disponible y su ScrollView hace el resto.
  const rootStyle = useAnimatedStyle(() => ({
    paddingBottom: fixedH ? 0 : -keyboard.height.value,
  }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY:
          (1 - progress.value) * (height || 800) + (fixedH ? keyboard.height.value : 0),
      },
    ],
  }));

  return (
    <Animated.View style={[styles.root, rootStyle]}>
      <AnimatedPressable style={[styles.backdrop, backdropStyle]} onPress={onClose} />
      <Animated.View
        style={[
          styles.sheet,
          { paddingBottom: keyboardVisible ? 12 : insets.bottom + 16 },
          fixedH ? { height: fixedH } : null,
          accentBorder ? { borderTopWidth: 2.5, borderTopColor: t.colors.accent } : null,
          sheetStyle,
        ]}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
      >
        <View style={styles.grip} />
        {children}
      </Animated.View>
    </Animated.View>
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
