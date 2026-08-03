import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../src/theme/useTheme";
import { brandFonts } from "../src/theme/fonts";
import { SKINS } from "../src/features/skins/catalog";
import { CategoryCard } from "../src/features/skins/CategoryCard";
import type { Skin } from "../src/features/skins/types";

// Pantalla de QA visual: los 8 skins × 3 matices en grilla. Ruta /skins-preview.
// Sirve para revisar el render y el contraste a ojo (los tintables cambian de
// color con el matiz; los fijos se ven igual, su paleta es cerrada).
const HUES = [20, 150, 275];

export default function SkinsPreview() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const router = useRouter();
  const styles = makeStyles(t);

  const priceLabel = (skin: Skin): string => {
    if (skin.kind === "tintable") return `${skin.price.amount} geckocoins`;
    if (skin.price.amount === 0) return tr("store.desbloqueable");
    return `${skin.price.amount} gcoins`;
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={tr("common.volver")}>
          <ArrowLeft size={22} color={t.colors.text} />
        </Pressable>
        <Text style={styles.title}>Skins · preview</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {SKINS.map((skin) => (
          <View key={skin.id} style={styles.group}>
            <Text style={styles.skinName}>
              {tr(skin.name)} · {skin.rarity} · {priceLabel(skin)}
            </Text>
            <View style={styles.row}>
              {HUES.map((h) => (
                <View key={h} style={styles.cell}>
                  <CategoryCard skin={skin} hue={h} label="estudio" progress={{ done: 2, total: 3 }} />
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: t.spacing.lg,
      paddingTop: 6,
      paddingBottom: 14,
    },
    title: { fontSize: 22, fontFamily: brandFonts.h800, color: t.colors.text },
    body: { padding: t.spacing.lg, gap: 22, paddingBottom: 48 },
    group: { gap: 8 },
    skinName: { fontSize: 13, fontFamily: brandFonts.h700, color: t.colors.textSoft },
    row: { flexDirection: "row", gap: 10 },
    cell: { flex: 1 },
  });
