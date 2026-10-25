import { useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, Redirect } from "expo-router";
import { useTranslation } from "react-i18next";
import { brandFonts } from "../src/theme/fonts";
import { ChestBackground } from "../src/features/chests/ChestBackground";
import { PrizeRoulette } from "../src/features/chests/PrizeRoulette";
import type { ChestKind, Prize } from "../src/features/chests/api";

// Pantalla de QA visual de la ruleta del cofre (como /skins-preview): gira con un
// premio FALSO, sin gastar ningún cofre ni tocar el servidor. Ruta /ruleta-preview.
// Sirve para iterar el estilo de la ruleta (Oscar, 17 oct).
const PRIZES: Prize[] = [
  { type: "xp", amount: 50 },
  { type: "geckcoin", amount: 30 },
  { type: "item", kind: "protector", amount: 1 },
  { type: "gcoin", amount: 5 },
];

export default function RuletaPreview() {
  // Solo desarrollo: en producción esta ruta no existe para la gente (vuelve al inicio).
  if (!__DEV__) return <Redirect href="/" />;
  return <RuletaPreviewDev />;
}

function RuletaPreviewDev() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [kind, setKind] = useState<ChestKind>("comun");
  const [round, setRound] = useState(0);
  const prize = PRIZES[round % PRIZES.length];

  return (
    <View style={StyleSheet.absoluteFill}>
      <ChestBackground kind={kind} />
      <View style={[styles.body, { paddingTop: insets.top + height * 0.08, paddingBottom: insets.bottom + 28 }]}>
        <Text style={styles.title}>{t("cofre.tuPremio")}</Text>
        <View style={styles.middle}>
          <PrizeRoulette key={`${kind}-${round}`} kind={kind} prize={prize} width={Math.min(width - 48, 420)} onDone={() => undefined} />
        </View>
        <View style={styles.footer}>
          <Pressable onPress={() => setRound((r) => r + 1)} style={styles.btn} accessibilityRole="button">
            <Text style={styles.btnTxt}>Girar otra vez</Text>
          </Pressable>
          <Pressable onPress={() => { setKind((k) => (k === "comun" ? "morado" : "comun")); setRound((r) => r + 1); }} style={styles.link} accessibilityRole="button">
            <Text style={styles.linkTxt}>{kind === "comun" ? "Ver cofre épico (morado)" : "Ver cofre común (azul)"}</Text>
          </Pressable>
          <Pressable onPress={() => router.back()} style={styles.link} accessibilityRole="button">
            <Text style={styles.linkTxt}>Salir</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: "center", paddingHorizontal: 24 },
  title: { color: "#fff", fontFamily: brandFonts.h800, fontSize: 32, textAlign: "center" },
  middle: { flex: 1, width: "100%", alignItems: "center", justifyContent: "center" },
  footer: { width: "100%", maxWidth: 420, alignItems: "center", gap: 10 },
  btn: { alignSelf: "stretch", height: 52, borderRadius: 999, backgroundColor: "#FFD166", alignItems: "center", justifyContent: "center", borderBottomWidth: 5, borderBottomColor: "#D9A93A" },
  btnTxt: { color: "#2B1D2E", fontFamily: brandFonts.h800, fontSize: 16 },
  link: { paddingVertical: 8 },
  linkTxt: { color: "#fff", fontFamily: brandFonts.h700, fontSize: 14, opacity: 0.9 },
});
