import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useTheme, type Theme } from "../../theme/useTheme";

// Primitivas del skeleton de carga, portadas del web (`.sk` / `.sk-rise` en
// index.css):
//
//   <Sk />         una pieza gris con SHIMMER: un gradiente que barre de
//                  izquierda a derecha en loop (1.3s), igual que `.sk::after`.
//   <SkRise i={n}> el REVELADO EN CASCADA: cada pieza entra con fade + subida,
//                  escalonada 55ms por índice, igual que `.sk-rise`.
//
// El barrido usa react-native-svg (ya está en el dev client) en vez de
// expo-linear-gradient: RN no tiene gradientes nativos y sumar el módulo
// obligaría a rebuildear el cliente.
//
// Todas las piezas comparten UN SOLO reloj (`SkeletonSweep` → contexto): con 20
// cajas en pantalla eso es una animación en el hilo de UI, no veinte, y además
// barren en fase (como en CSS, donde todas arrancan juntas).

const SWEEP_MS = 1300; // = animation: sk-shimmer 1.3s infinite
const RISE_MS = 450; // = sk-rise .45s
const RISE_STAGGER_MS = 55; // = calc(var(--i) * 55ms)
const RISE_Y = 9; // = translateY(.55rem)

// El reloj compartido: 0 → 1 en loop. Cada <Sk> lo convierte en un translateX
// según su propio ancho.
const SweepCtx = createContext<SharedValue<number> | null>(null);

/** Envuelve un skeleton de pantalla: crea el reloj del barrido para sus piezas. */
export function SkeletonSweep({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduce) return; // sin animación: la pieza queda gris y quieta
    progress.value = withRepeat(
      withTiming(1, { duration: SWEEP_MS, easing: Easing.linear }),
      -1,
      false,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce]);

  return <SweepCtx.Provider value={progress}>{children}</SweepCtx.Provider>;
}

/**
 * Una pieza del armazón: rectángulo relleno con el gris neutro del tema
 * (`surface2`) y un brillo que lo barre. El tamaño/redondeo van por `style`,
 * como cualquier View.
 */
export function Sk({ style, children }: { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const t = useTheme();
  const progress = useContext(SweepCtx);
  // El ancho no se sabe hasta medir (muchas piezas son `width: "60%"`), y el
  // barrido necesita recorrer exactamente ese ancho.
  const [w, setW] = useState(0);

  const sweep = useAnimatedStyle(() => {
    if (!progress || !w) return { opacity: 0 };
    // -w → +w: el brillo entra por la izquierda y sale por la derecha.
    return { opacity: 1, transform: [{ translateX: -w + progress.value * 2 * w }] };
  });

  return (
    <View
      style={[{ backgroundColor: t.colors.surface2, overflow: "hidden" }, style]}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
    >
      {w > 0 && (
        <Animated.View style={[StyleSheet.absoluteFill, sweep]}>
          <Sweep t={t} width={w} />
        </Animated.View>
      )}
      {children}
    </View>
  );
}

// El brillo: transparente → luz → transparente. En claro es un blanco marcado
// sobre el beige; en oscuro, un velo tenue (un blanco fuerte sobre #23272f
// quedaría como un flash).
function Sweep({ t, width }: { t: Theme; width: number }) {
  const alpha = t.scheme === "dark" ? 0.07 : 0.55;
  return (
    <Svg width={width} height="100%">
      <Defs>
        <LinearGradient id="skSweep" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#fff" stopOpacity={0} />
          <Stop offset="0.5" stopColor="#fff" stopOpacity={alpha} />
          <Stop offset="1" stopColor="#fff" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#skSweep)" />
    </Svg>
  );
}

/**
 * Revelado en cascada: el bloque entra con fade + subida, con un retardo de
 * `i * 55ms`. Es lo que hace que el armazón se "arme" en vez de aparecer de
 * golpe. `i` es la posición visual de arriba abajo.
 */
export function SkRise({
  i = 0,
  style,
  children,
}: {
  i?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const reduce = useReducedMotion();
  const opacity = useSharedValue(reduce ? 1 : 0);
  const y = useSharedValue(reduce ? 0 : RISE_Y);

  useEffect(() => {
    if (reduce) return; // accesibilidad: todo visible de una, sin parpadeos
    const delay = i * RISE_STAGGER_MS;
    const easing = Easing.bezier(0.22, 0.7, 0.24, 1);
    opacity.value = withDelay(delay, withTiming(1, { duration: RISE_MS, easing }));
    y.value = withDelay(delay, withTiming(0, { duration: RISE_MS, easing }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, i]);

  const anim = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: y.value }],
  }));

  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

/** Atajo: una pieza que además entra en cascada (el caso más común). */
export function SkLine({ i, style }: { i?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <SkRise i={i}>
      <Sk style={style} />
    </SkRise>
  );
}

/** Contenedor de tarjeta del skeleton: calca la "piel sticker" de las cards
 *  reales (superficie + borde + labio inferior + sombra), para que el armazón
 *  tenga el MISMO relieve que lo que va a aparecer. */
export function useSkCardStyle() {
  const t = useTheme();
  return useMemo(
    () => ({
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      ...t.shadow.card,
    }),
    [t],
  );
}
