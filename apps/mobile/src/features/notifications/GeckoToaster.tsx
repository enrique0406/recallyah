import { useEffect, useRef } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePathname } from "expo-router";
import { markNotificationOpened } from "./api";
import { GeckoToast } from "./GeckoToast";
import { useGeckoToasts } from "./store";

// Capa global del gecko: renderiza la cola. Los toasts NO se auto-cierran: se
// quedan hasta que el usuario los toca o cambia de pantalla. Se monta una vez
// en el layout raíz. El toque marca la notificación como abierta en el backend
// (mide CTR). EXIT_MS = duración de la animación de salida.
const EXIT_MS = 400;

export function GeckoToaster() {
  const toasts = useGeckoToasts((s) => s.toasts);
  const beginLeave = useGeckoToasts((s) => s.beginLeave);
  const remove = useGeckoToasts((s) => s.remove);
  const timers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const firstPath = useRef(true);

  useEffect(() => {
    const t = timers.current;
    return () => Object.values(t).forEach(clearTimeout);
  }, []);

  function dismiss(id: number, opened: boolean) {
    clearTimeout(timers.current[id]);
    const toast = useGeckoToasts.getState().toasts.find((x) => x.id === id);
    if (toast?.leaving) return; // ya está saliendo: no re-disparar
    if (opened && toast?.eventId) void markNotificationOpened(toast.eventId);
    beginLeave(id);
    timers.current[id] = setTimeout(() => remove(id), EXIT_MS);
  }

  // Al cambiar de pantalla los toasts visibles se descartan: no deben quedar
  // flotando sobre la pantalla nueva (igual que el web en viewport móvil).
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false;
      return;
    }
    for (const t of useGeckoToasts.getState().toasts) dismiss(t.id, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  if (toasts.length === 0) return null;

  const hostW = Math.min(420, width - 24);

  return (
    <View
      style={[
        styles.host,
        { top: insets.top + 12, width: hostW, left: (width - hostW) / 2 },
      ]}
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
    >
      {toasts.map((t) => (
        <GeckoToast
          key={t.id}
          messenger={t.messenger}
          title={t.title}
          body={t.body}
          tag={t.tag}
          corner={t.corner}
          delay={t.delay}
          leaving={t.leaving}
          onDismiss={() => dismiss(t.id, true)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    alignItems: "center",
    zIndex: 100001,
    elevation: 100001,
  },
});
