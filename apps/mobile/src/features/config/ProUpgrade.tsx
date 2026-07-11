import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, Sparkles } from "lucide-react-native";
import type { AuthUser } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { BottomSheet } from "../../shell/BottomSheet";
import { useAuth } from "../../auth/AuthContext";
import { api } from "../../lib/api";

// Lo que incluye cada plan (espeja el ProModal del web).
const FREE = [
  "15 eventos (rutinas + hábitos)",
  "5 etiquetas con color",
  "IA por voz: hasta 50 palabras por pedido",
  "Recordatorios y calendario",
  "Tu gecko, rachas y medallas",
];
const PRO = [
  "Eventos ilimitados",
  "Etiquetas y colores ilimitados",
  "IA por voz sin límite",
  "Tu gecko a tope + skins exclusivos",
  "Acceso anticipado a lo nuevo",
];

// Botón "Pro" flotante a la izquierda del asistente (mismo lugar que el web) +
// la hoja que muestra qué incluye el plan y activa. Se oculta si ya sos Pro.
// Se monta una vez en el layout de tabs, junto a <Assistant/>.
export function ProUpgrade() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const { user, setUser } = useAuth();
  const [open, setOpen] = useState(false);

  if (user?.isPro) return null; // ya es Pro: nada que ofrecer

  return (
    <>
      <Pressable
        style={[styles.fab, { top: insets.top + 12 }]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Mejorar a Pro"
      >
        <Sparkles size={13} color={t.colors.onAccent} />
        <Text style={styles.fabText}>Pro</Text>
      </Pressable>

      <ProSheet
        visible={open}
        onClose={() => setOpen(false)}
        onActivated={(u) => {
          setUser(u);
          setOpen(false);
        }}
      />
    </>
  );
}

function ProSheet({
  visible,
  onClose,
  onActivated,
}: {
  visible: boolean;
  onClose: () => void;
  onActivated: (u: AuthUser) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [busy, setBusy] = useState(false);

  const upgrade = () => {
    if (busy) return;
    setBusy(true);
    api
      .activatePro()
      .then((u) => {
        Alert.alert("¡Ya sos Pro! ✨", "Se destrabaron todos los límites. ¡A disfrutarlo!");
        onActivated(u);
      })
      .catch(() => Alert.alert("Ups", "No se pudo activar el plan. Probá de nuevo."))
      .finally(() => setBusy(false));
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.head}>
        <Sparkles size={20} color={t.colors.accent} />
        <Text style={styles.title}>Recallyah Pro</Text>
        <Text style={styles.price}>
          $3.99<Text style={styles.priceUnit}>/mes</Text>
        </Text>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.body}
      >
        <Text style={styles.planLabel}>PRO — todo, sin límites</Text>
        {PRO.map((f) => (
          <Row key={f} text={f} on styles={styles} t={t} />
        ))}

        <Text style={[styles.planLabel, { marginTop: 16 }]}>GRATIS (tu plan actual)</Text>
        {FREE.map((f) => (
          <Row key={f} text={f} styles={styles} t={t} />
        ))}

        <Pressable
          onPress={upgrade}
          disabled={busy}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.cta,
            pressed && !busy && styles.ctaPressed,
            busy && { opacity: 0.7 },
          ]}
        >
          {busy ? (
            <ActivityIndicator color={t.colors.onAccent} />
          ) : (
            <Text style={styles.ctaText}>Mejorar a Pro</Text>
          )}
        </Pressable>
        <Pressable onPress={onClose} style={styles.later} hitSlop={6}>
          <Text style={styles.laterText}>Quizás después</Text>
        </Pressable>
      </ScrollView>
    </BottomSheet>
  );
}

function Row({
  text,
  on,
  styles,
  t,
}: {
  text: string;
  on?: boolean;
  styles: ReturnType<typeof makeStyles>;
  t: Theme;
}) {
  return (
    <View style={styles.featRow}>
      <Check size={16} color={on ? t.colors.accent : t.colors.textFaint} />
      <Text style={styles.featText}>{text}</Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    // Botón flotante (pill) a la izquierda del asistente (que está en right:14, w:42).
    fab: {
      position: "absolute",
      right: 64,
      height: 42,
      paddingHorizontal: 14,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.accent,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      zIndex: 35,
      ...t.shadow.card,
      elevation: 8,
    },
    fabText: { fontSize: 14, fontFamily: brandFonts.h800, color: t.colors.onAccent },

    // Hoja
    head: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
    title: { flex: 1, fontSize: 18, fontFamily: brandFonts.h800, color: t.colors.text },
    price: { fontSize: 18, fontFamily: brandFonts.h800, color: t.colors.text },
    priceUnit: { fontSize: 12, fontFamily: brandFonts.body600, color: t.colors.textSoft },
    body: { maxHeight: 440 },
    planLabel: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      letterSpacing: 0.5,
      color: t.colors.textFaint,
      marginTop: 8,
      marginBottom: 8,
    },
    featRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 5 },
    featText: { flex: 1, fontSize: 14, fontFamily: brandFonts.body600, color: t.colors.text },
    cta: {
      marginTop: 20,
      height: 50,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.accent,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.accentDeep,
      alignItems: "center",
      justifyContent: "center",
    },
    ctaPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
    ctaText: { fontSize: 16, fontFamily: brandFonts.h800, color: t.colors.onAccent },
    later: { alignSelf: "center", marginTop: 12, paddingVertical: 6 },
    laterText: { fontSize: 14, fontFamily: brandFonts.body600, color: t.colors.textSoft },
  });
