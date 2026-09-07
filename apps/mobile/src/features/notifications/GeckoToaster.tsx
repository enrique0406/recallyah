import { useEffect, useRef } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { markNotificationDismissed, markNotificationOpened } from "./api";
import { GeckoToast } from "./GeckoToast";
import { useGeckoToasts } from "./store";

// Capa global del gecko: renderiza la cola. Los toasts NO se auto-cierran ni
// tienen límite de tiempo: se quedan —incluso al cambiar de pantalla— hasta que
// el usuario los aparta con un swipe, o los toca. El toque marca la notificación
// como ABIERTA en el backend (mide CTR); el swipe la marca como DESCARTADA. Las
// dos la sacan de los pendientes, así que un aviso que el usuario ya vio no
// vuelve a aparecer en el próximo poll ni al reabrir la app.
// EXIT_MS = duración de la animación de salida por toque.
const EXIT_MS = 400;

export function GeckoToaster() {
  const toasts = useGeckoToasts((s) => s.toasts);
  const beginLeave = useGeckoToasts((s) => s.beginLeave);
  const remove = useGeckoToasts((s) => s.remove);
  const timers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  useEffect(() => {
    const t = timers.current;
    return () => Object.values(t).forEach(clearTimeout);
  }, []);

  // Toque: cuenta como "abierta" y la cierra con la animación de salida.
  function open(id: number) {
    clearTimeout(timers.current[id]);
    const toast = useGeckoToasts.getState().toasts.find((x) => x.id === id);
    if (toast?.leaving) return; // ya está saliendo: no re-disparar
    if (toast?.eventId) void markNotificationOpened(toast.eventId);
    beginLeave(id);
    timers.current[id] = setTimeout(() => remove(id), EXIT_MS);
  }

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
          onPress={() => open(t.id)}
          onSwipeOut={() => {
            if (t.eventId) void markNotificationDismissed(t.eventId);
            remove(t.id);
          }}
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
