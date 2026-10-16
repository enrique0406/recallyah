import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut, ZoomIn } from "react-native-reanimated";
import { brandFonts } from "../theme/fonts";

// Tarjeta de modal de la Parte 7 (estilo del ejemplo de Oscar
// `pocion-protector-pantallas.png`): fondo oscurecido, tarjeta crema centrada
// que entra con resorte, ilustración arriba, título, texto y botón dorado.
// Capa propia (no <Modal> de RN) para que AdMob pueda presentarse encima.

export function CardModal({ art, children }: { art?: ReactNode; children: ReactNode }) {
  return (
    <Animated.View style={styles.scrim} entering={FadeIn.duration(160)} exiting={FadeOut.duration(160)}>
      <Animated.View style={styles.card} entering={ZoomIn.springify().damping(14).mass(0.6)}>
        {art ? <View style={styles.glow}>{art}</View> : null}
        {children}
      </Animated.View>
    </Animated.View>
  );
}

export function ModalTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function ModalText({ children }: { children: ReactNode }) {
  return <Text style={styles.msg}>{children}</Text>;
}

export function ModalPill({ children }: { children: ReactNode }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.pillTxt}>{children}</Text>
    </View>
  );
}

export function ModalButton({ label, onPress, disabled }: { label: ReactNode; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.btn, pressed && styles.btnDown]}
      accessibilityRole="button"
    >
      {typeof label === "string" ? <Text style={styles.btnTxt}>{label}</Text> : label}
    </Pressable>
  );
}

export const modalStyles = StyleSheet.create({
  btnTxt: { fontFamily: brandFonts.h800, fontSize: 15, color: "#2B1D2E" },
});

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(20,14,24,0.55)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    zIndex: 1000,
    elevation: 12,
  },
  card: {
    width: "100%",
    maxWidth: 330,
    backgroundColor: "#FFFBF2",
    borderRadius: 26,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    alignItems: "center",
    gap: 6,
    borderBottomWidth: 4,
    borderBottomColor: "#E8DCC4",
  },
  glow: {
    width: 104,
    height: 104,
    borderRadius: 52,
    overflow: "hidden",
    backgroundColor: "rgba(143,211,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontFamily: brandFonts.h800, fontSize: 19, color: "#2B1D2E", textAlign: "center" },
  msg: { fontFamily: brandFonts.body500, fontSize: 14, color: "#5B4E5E", textAlign: "center" },
  pill: { backgroundColor: "#DDF0FF", borderRadius: 999, paddingVertical: 6, paddingHorizontal: 14 },
  pillTxt: { fontFamily: brandFonts.h700, fontSize: 14, color: "#1A8FE0" },
  btn: {
    alignSelf: "stretch",
    alignItems: "center",
    backgroundColor: "#F2B705",
    borderRadius: 999,
    paddingVertical: 11,
    marginTop: 4,
    borderBottomWidth: 4,
    borderBottomColor: "#C99400",
  },
  btnDown: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
  btnTxt: { fontFamily: brandFonts.h800, fontSize: 15, color: "#2B1D2E" },
});
