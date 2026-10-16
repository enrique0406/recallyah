import { useEffect } from "react";
import { StyleSheet, Text } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";
import { useTheme } from "../theme/useTheme";
import { brandFonts } from "../theme/fonts";
import { playFx } from "../lib/sound";

// Mini notificación arriba que se cierra sola (spec 2.2: aviso de día futuro).
// API de módulo, como los diálogos: `showMiniToast("…")` desde cualquier lado.
const useMiniToast = create<{ text: string | null; n: number }>(() => ({ text: null, n: 0 }));

export function showMiniToast(text: string): void {
  useMiniToast.setState((s) => ({ text, n: s.n + 1 }));
  playFx("aviso");
}

export function MiniToast() {
  const { text, n } = useMiniToast();
  const t = useTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!text) return;
    const id = setTimeout(() => useMiniToast.setState({ text: null }), 2500);
    return () => clearTimeout(id);
  }, [text, n]);

  if (!text) return null;
  return (
    <Animated.View
      key={n}
      entering={FadeInUp.duration(180)}
      exiting={FadeOutUp.duration(180)}
      pointerEvents="none"
      style={[
        styles.wrap,
        {
          top: insets.top + 8,
          backgroundColor: t.colors.surface,
          borderColor: t.colors.border,
          borderBottomColor: t.colors.cardLip,
        },
      ]}
    >
      <Text style={[styles.text, { color: t.colors.text }]}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 16,
    right: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderBottomWidth: 3,
    zIndex: 1000,
    elevation: 12,
  },
  text: { fontFamily: brandFonts.body600, fontSize: 14, textAlign: "center" },
});
