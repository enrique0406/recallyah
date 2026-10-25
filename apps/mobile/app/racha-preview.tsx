import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter, Redirect } from "expo-router";
import { brandFonts } from "../src/theme/fonts";
import { showStreakCheck, showStreakSaved } from "../src/features/streak/StreakModals";

// Pantalla de QA visual de los protectores de racha (como /skins-preview): abre los
// modales con datos FALSOS, sin tocar el servidor. Ruta /racha-preview. Los
// modales se pintan en la capa raíz (StreakModals), encima de esta pantalla.
const USADO = { tipo: "usado", dia: "2026-10-16", racha: 12, quedan: 1 } as const;
const RIESGO = { tipo: "riesgo", dia: "2026-10-16", racha: 12, video: true, precio: { geckcoin: 150, gcoin: 75 } } as const;

export default function RachaPreview() {
  // Solo desarrollo: en producción esta ruta no existe para la gente (vuelve al inicio).
  if (!__DEV__) return <Redirect href="/" />;
  return <RachaPreviewDev />;
}

function RachaPreviewDev() {
  const router = useRouter();
  const { m } = useLocalSearchParams<{ m?: string }>();
  useEffect(() => {
    const id = setTimeout(() => (m === "salvada" ? showStreakSaved(14) : showStreakCheck(m === "riesgo" ? RIESGO : USADO)), 400);
    return () => clearTimeout(id);
  }, [m]);
  return (
    <View style={styles.wrap}>
      <Text style={styles.h}>Protectores de racha (vista previa)</Text>
      <Pressable style={styles.btn} onPress={() => showStreakCheck(USADO)}><Text style={styles.t}>Protector usado</Text></Pressable>
      <Pressable style={styles.btn} onPress={() => showStreakCheck(RIESGO)}><Text style={styles.t}>Racha en riesgo</Text></Pressable>
      <Pressable style={styles.btn} onPress={() => showStreakSaved(14)}><Text style={styles.t}>Racha salvada</Text></Pressable>
      <Pressable style={styles.link} onPress={() => router.back()}><Text style={styles.l}>Salir</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, backgroundColor: "#17181C", padding: 24 },
  h: { color: "#fff", fontFamily: brandFonts.h800, fontSize: 18, textAlign: "center", marginBottom: 8 },
  btn: { alignSelf: "stretch", height: 50, borderRadius: 12, backgroundColor: "#4DC3F2", alignItems: "center", justifyContent: "center" },
  t: { color: "#0E2430", fontFamily: brandFonts.h800, fontSize: 16 },
  link: { padding: 10 },
  l: { color: "#fff", fontFamily: brandFonts.h700, fontSize: 14 },
});
