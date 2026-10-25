import type { ReactNode } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { brandFonts } from "../theme/fonts";
import { useTheme } from "../theme/useTheme";

// Pantalla vacía de toda la app (Oscar, 17 oct): el gecko sentado de Notas, con el
// texto debajo. Un solo componente para que "no hay nada" se vea igual en todas partes.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const GECKO = require("../../assets/gecko-notas.png");

export function EmptyGecko({ children, size = 112, sub }: { children: ReactNode; size?: number; sub?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={styles.wrap}>
      <Image source={GECKO} style={{ width: size, height: size }} resizeMode="contain" accessible={false} />
      <Text style={[styles.lead, { color: t.colors.textFaint }]}>{children}</Text>
      {sub ? <Text style={[styles.sub, { color: t.colors.textFaint }]}>{sub}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingVertical: 28, paddingHorizontal: 24, gap: 8 },
  lead: { fontFamily: brandFonts.body600, fontSize: 15, textAlign: "center" },
  sub: { fontFamily: brandFonts.body500, fontSize: 13, textAlign: "center" },
});
