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
import { Check, Lock, Sparkles } from "lucide-react-native";
import type { AuthUser } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { BottomSheet } from "../../shell/BottomSheet";
import { useAuth } from "../../auth/AuthContext";
import { api } from "../../lib/api";
import {
  FREE_LIMITS,
  MAX_TAGS_PRO,
  PRO_AI_DAILY,
  useProModal,
  type ProReason,
} from "./pro";

// Las dos listas dicen el MISMO número para lo mismo, en el mismo orden: así el
// beneficio se lee de un vistazo (15 → sin tope · 5 → 12 · 3 → 100 · 50 → sin tope).
const FREE = [
  `${FREE_LIMITS.events} eventos activos (rutinas + hábitos)`,
  `${FREE_LIMITS.tags} etiquetas con color`,
  `${FREE_LIMITS.aiPerDay} pedidos a la IA por día`,
  `Dictado de hasta ${FREE_LIMITS.aiWords} palabras`,
  "Recordatorios, calendario y notas",
];

// NADA de "skins exclusivos" ni "gecko a tope": el gecko, las rachas y los skins
// se ganan con HÁBITOS, no se compran (no es pay-to-win). Pro solo levanta topes
// de uso. Y las etiquetas no son "ilimitadas": el color es único por tag en la DB,
// así que el techo real es la paleta (12).
const PRO = [
  "Eventos activos ilimitados",
  `${MAX_TAGS_PRO} etiquetas (todos los colores)`,
  `${PRO_AI_DAILY} pedidos a la IA por día`,
  "Dictado sin límite de palabras",
  "Recordatorios, calendario y notas",
];

// Aviso de tope: solo cuando la hoja se abrió porque el usuario CHOCÓ un límite.
const LIMIT_COPY: Record<Exclude<ProReason, null>, { title: string; body: string }> = {
  events: {
    title: `Llegaste a los ${FREE_LIMITS.events} eventos del plan gratis`,
    body: "Con Pro creás los que quieras — o archivá alguno para hacer lugar.",
  },
  tags: {
    title: `Llegaste a las ${FREE_LIMITS.tags} etiquetas del plan gratis`,
    body: `Con Pro llegás hasta ${MAX_TAGS_PRO}, una por cada color de la paleta.`,
  },
  ai: {
    title: `El plan gratis dicta hasta ${FREE_LIMITS.aiWords} palabras por pedido`,
    body: "Con Pro le dictás a la IA sin límite de largo.",
  },
  aiDaily: {
    title: `Usaste tus ${FREE_LIMITS.aiPerDay} pedidos a la IA de hoy`,
    body: `Con Pro tenés ${PRO_AI_DAILY} por día. Si no, vuelven mañana.`,
  },
};

// Botón "Pro" flotante a la izquierda del asistente (mismo lugar que el web) +
// la hoja que muestra qué incluye el plan y activa. Se oculta si ya sos Pro.
// Se monta una vez en el layout de tabs, junto a <Assistant/>: por eso el botón
// sale en TODAS las secciones sin repetirlo en cada pantalla.
//
// La hoja NO la abre solo el botón: vive en el store `useProModal`, así que
// cualquier gate de límite (crear evento #16, etiqueta #6, dictado largo) la
// abre con showPro(motivo) y aparece con el aviso de tope arriba.
export function ProUpgrade() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const { user, setUser } = useAuth();
  const { open, reason, show, hide } = useProModal();

  if (user?.isPro) return null; // ya es Pro: nada que ofrecer (y no hay topes)

  return (
    <>
      <Pressable
        style={[styles.fab, { top: insets.top + 12 }]}
        onPress={() => show(null)}
        accessibilityRole="button"
        accessibilityLabel="Mejorar a Pro"
      >
        <Sparkles size={13} color={t.colors.onAccent} />
        <Text style={styles.fabText}>Pro</Text>
      </Pressable>

      <ProSheet
        visible={open}
        reason={reason}
        onClose={hide}
        onActivated={(u) => {
          setUser(u);
          hide();
        }}
      />
    </>
  );
}

function ProSheet({
  visible,
  reason,
  onClose,
  onActivated,
}: {
  visible: boolean;
  reason: ProReason;
  onClose: () => void;
  onActivated: (u: AuthUser) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [busy, setBusy] = useState(false);
  const limit = reason ? LIMIT_COPY[reason] : null;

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
        {limit ? (
          <View style={styles.limitCard}>
            <Lock size={18} color={t.colors.accentText} />
            <View style={{ flex: 1 }}>
              <Text style={styles.limitTitle}>{limit.title}</Text>
              <Text style={styles.limitBody}>{limit.body}</Text>
            </View>
          </View>
        ) : null}

        <Text style={styles.planLabel}>PRO — todo, sin límites</Text>
        {PRO.map((f) => (
          <Row key={f} text={f} on styles={styles} t={t} />
        ))}

        <Text style={[styles.planLabel, { marginTop: 16 }]}>GRATIS (tu plan actual)</Text>
        {FREE.map((f) => (
          <Row key={f} text={f} styles={styles} t={t} />
        ))}

        <Text style={styles.note}>
          Tu gecko, las rachas, las medallas y los skins se ganan con hábitos: no se compran.
          Pro solo levanta los topes de uso.
        </Text>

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
    // Aviso de tope (solo si la hoja se abrió por chocar un límite).
    limitCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      backgroundColor: t.colors.accentSoft,
      borderRadius: t.radius.md,
      padding: 12,
      marginTop: 10,
    },
    limitTitle: { fontSize: 14, fontFamily: brandFonts.h800, color: t.colors.accentText },
    limitBody: {
      fontSize: 13,
      fontFamily: brandFonts.body600,
      color: t.colors.accentText,
      opacity: 0.85,
      marginTop: 2,
    },
    planLabel: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      letterSpacing: 0.5,
      color: t.colors.textFaint,
      marginTop: 8,
      marginBottom: 8,
    },
    note: {
      fontSize: 12,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      lineHeight: 17,
      marginTop: 12,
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
