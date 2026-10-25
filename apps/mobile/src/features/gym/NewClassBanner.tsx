import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as SecureStore from "expo-secure-store";
import { X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { brandFonts } from "../../theme/fonts";
import { useTheme } from "../../theme/useTheme";
import { vibrar } from "../../lib/sound";
import type { GymClassItem } from "./useGymClasses";

// Al entrar a la app, si el gimnasio publicó una clase que la persona aún no vio
// ni respondió, una franja sobria le muestra dónde está la sección Clases (Oscar,
// 17 oct). Se avisa una vez por clase: tocar "Ver" o la X la marca como vista.
const KEY = "recallyah.clases-vistas";

export function useUnseenClasses(classes: GymClassItem[]) {
  const [seen, setSeen] = useState<string[] | null>(null);

  useEffect(() => {
    let vivo = true;
    SecureStore.getItemAsync(KEY)
      .then((v) => vivo && setSeen(v ? (JSON.parse(v) as string[]) : []))
      .catch(() => vivo && setSeen([]));
    return () => {
      vivo = false;
    };
  }, []);

  const unseen = useMemo(() => (seen ? classes.filter((c) => !c.response && !seen.includes(c.id)) : []), [classes, seen]);

  const markSeen = useCallback(() => {
    if (!seen) return;
    // Solo las ids de clases que siguen vivas: así la lista guardada no crece sin fin.
    const next = [...new Set([...classes.map((c) => c.id), ...seen.filter((id) => classes.some((c) => c.id === id))])];
    setSeen(next);
    void SecureStore.setItemAsync(KEY, JSON.stringify(next)).catch(() => undefined);
  }, [classes, seen]);

  return { unseen, markSeen };
}

export function NewClassBanner({ unseen, onOpen, onDismiss }: { unseen: GymClassItem[]; onOpen: () => void; onDismiss: () => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  if (unseen.length === 0) return null;
  const one = unseen[0];
  const text = unseen.length === 1 ? tr("clases.nuevaUna", { title: one.title, gym: one.gym }) : tr("clases.nuevasVarias", { n: unseen.length, gym: one.gym });
  return (
    <View style={[styles.wrap, { backgroundColor: t.colors.surface, borderColor: t.colors.border }]}>
      <Pressable
        style={styles.main}
        onPress={() => {
          vibrar("modal-abre");
          onOpen();
        }}
        accessibilityRole="button"
      >
        <Text style={[styles.text, { color: t.colors.text }]} numberOfLines={2}>
          {text}
        </Text>
        <Text style={[styles.cta, { color: t.colors.accent }]}>{tr("clases.ver")}</Text>
      </Pressable>
      <Pressable onPress={onDismiss} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr("clases.cerrar")} style={styles.x}>
        <X size={16} color={t.colors.textFaint} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", marginHorizontal: 18, marginBottom: 10, borderWidth: 1, borderRadius: 10 },
  main: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11, paddingLeft: 14 },
  text: { flex: 1, fontFamily: brandFonts.body600, fontSize: 13, lineHeight: 18 },
  cta: { fontFamily: brandFonts.h800, fontSize: 13 },
  x: { paddingHorizontal: 12, paddingVertical: 12 },
});
