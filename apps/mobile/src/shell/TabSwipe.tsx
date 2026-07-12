import { useCallback, type ReactNode } from "react";
import { View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { usePathname, useRouter } from "expo-router";
import { tapHaptic } from "../lib/haptics";

// Deslizar horizontalmente para cambiar de sección (Rutinas ↔ Hábitos ↔ Notas ↔
// Calendario ↔ Ajustes). El orden es EL MISMO que el de la barra de tabs, así el
// gesto coincide con lo que ves: arrastrás a la izquierda y avanzás a la derecha.
const TABS = ["/", "/habitos", "/notas", "/calendario", "/ajustes"] as const;

// Convivencia con los otros gestos horizontales de la app: las filas (SwipeRow)
// activan su pan a los 14px y los toasts del gecko a los 12px. Este va a 40px, así
// que si el dedo arranca sobre una fila, la fila gana SIEMPRE (activa primero, y
// gesture-handler cancela a los demás). El swipe de sección solo se lleva los
// gestos que empiezan en zona "muerta" (fondo, cabecera, huecos entre cards).
const ACTIVATE_X = 40;
// Y si el movimiento es vertical, ni se activa: manda el scroll.
const FAIL_Y = 22;
// Para consumar el cambio: o recorriste bastante, o lo hiciste con intención.
const MIN_DISTANCE = 70;
const MIN_VELOCITY = 500;

export function TabSwipe({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const go = useCallback(
    (dir: 1 | -1) => {
      // `pathname` de la tab índice puede venir como "/" o "/index" según cómo se
      // navegó; ambos mapean a la primera.
      const current = TABS.findIndex((p) => p === (pathname === "/index" ? "/" : pathname));
      if (current < 0) return; // no estamos en una tab (p.ej. un detalle) → no hacemos nada
      const next = current + dir;
      if (next < 0 || next >= TABS.length) return; // en los extremos, el gesto no hace nada
      tapHaptic();
      router.navigate(TABS[next]);
    },
    [pathname, router],
  );

  const pan = Gesture.Pan()
    .activeOffsetX([-ACTIVATE_X, ACTIVATE_X])
    .failOffsetY([-FAIL_Y, FAIL_Y])
    .runOnJS(true) // el callback navega: tiene que correr en el hilo de JS
    .onEnd((e) => {
      const far = Math.abs(e.translationX) > MIN_DISTANCE;
      const fast = Math.abs(e.velocityX) > MIN_VELOCITY;
      if (!far && !fast) return;
      go(e.translationX < 0 ? 1 : -1); // arrastrar a la izquierda = ir a la siguiente
    });

  return (
    <GestureDetector gesture={pan}>
      <View style={{ flex: 1 }}>{children}</View>
    </GestureDetector>
  );
}
