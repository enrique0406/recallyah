import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, Lock, Sparkles } from "lucide-react-native";
import type { AuthUser } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { BottomSheet } from "../../shell/BottomSheet";
import { useAuth } from "../../auth/AuthContext";
import { api } from "../../lib/api";
import { LegalDoc, type DocId } from "../legal/LegalDoc";
import { IAP_DISPONIBLE, SIN_COMPRAS, usePro, type ProCompra } from "./purchases";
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
  frozen: {
    title: "Este elemento está congelado",
    body: `Tu plan gratis permite ${FREE_LIMITS.events} activos. No se borró nada: con Pro vuelven todos, o elegí cuáles usar desde Ajustes.`,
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
      <ProFab style={[styles.fab, { top: insets.top + 12 }]} onPress={() => show(null)} />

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

// Botón "Pro" — calca el `.pro-fab` del web: píldora con el FONDO de la app y un
// BORDE de gradiente arcoíris que gira (4s, lineal). En CSS eso es un
// conic-gradient rotando su ángulo; RN no tiene conic, así que se hace igual que
// se hacía antes en la web: un cuadrado con el gradiente girando, RECORTADO por
// la píldora (overflow hidden), y encima un relleno del color de superficie que
// deja solo 2px de aro visible.
//
// Con react-native-svg + reanimated a propósito: los dos ya se usan en la app
// (ProgressRing, BootSplash). Skia está en package.json pero no lo usa nadie:
// no me apoyo en un módulo nativo sin probar.
const FAB_W = 66;
const FAB_H = 38;
const FAB_R = 12;
const BORDER = 2;
const GRAD = Math.ceil(Math.sqrt(FAB_W * FAB_W + FAB_H * FAB_H)); // tapa el giro
const RAINBOW = ["#f6c453", "#ff7eb3", "#7afcff", "#9e5dff", "#f6c453"]; // = el del web

function ProFab({ style, onPress }: { style: StyleProp<ViewStyle>; onPress: () => void }) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const spin = useSharedValue(0);

  useEffect(() => {
    spin.value = withRepeat(
      withTiming(1, { duration: 4000, easing: Easing.linear }),
      -1, // infinito
      false,
    );
  }, [spin]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));

  return (
    <Pressable
      style={({ pressed }) => [style, styles.fab, pressed && styles.fabPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Mejorar a Pro"
    >
      <Animated.View style={[styles.fabSpin, spinStyle]}>
        <Svg width={GRAD} height={GRAD}>
          <Defs>
            <LinearGradient id="proRing" x1="0" y1="0" x2="1" y2="1">
              {RAINBOW.map((c, i) => (
                <Stop key={c + i} offset={`${(i / (RAINBOW.length - 1)) * 100}%`} stopColor={c} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width={GRAD} height={GRAD} fill="url(#proRing)" />
        </Svg>
      </Animated.View>
      {/* Relleno interior: deja el gradiente asomando solo como borde. */}
      <View style={styles.fabInner} />
      <Text style={styles.fabText}>Pro</Text>
    </Pressable>
  );
}

interface SheetProps {
  visible: boolean;
  reason: ProReason;
  onClose: () => void;
  onActivated: (u: AuthUser) => void;
}

// El hook de compras SOLO se monta si el módulo nativo existe en este binario.
// `usePro` conecta con la tienda apenas se monta, y en un dev client sin `expo-iap`
// eso reventaba con "Cannot find native module 'ExpoIap'" (visto en el device).
//
// Dos componentes en vez de un `if` adentro del hook: llamar hooks condicionalmente
// es lo que rompe React. Acá cada variante llama SIEMPRE los mismos hooks.
function ProSheet(props: SheetProps) {
  return IAP_DISPONIBLE ? <ProSheetConTienda {...props} /> : <ProSheetSinTienda {...props} />;
}

function ProSheetConTienda(props: SheetProps) {
  return <ProSheetBody {...props} pro={usePro()} />;
}

function ProSheetSinTienda(props: SheetProps) {
  return <ProSheetBody {...props} pro={SIN_COMPRAS} />;
}

function ProSheetBody({
  visible,
  reason,
  onClose,
  onActivated,
  pro,
}: SheetProps & { pro: ProCompra }) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { disponible, offer, busy, error, comprar, restaurar } = pro;
  const limit = reason ? LIMIT_COPY[reason] : null;
  // Los legales se leen DENTRO de la hoja: sacar al usuario al navegador en medio
  // de una compra es la forma más rápida de perder la compra.
  const [leyendo, setLeyendo] = useState<DocId | null>(null);

  // Mientras las compras no estén vivas (productos sin crear en las consolas), la
  // tienda no devuelve precio. En ese caso NO se muestra ningún precio ni se
  // ofrece comprar: prometer "$3.99/mes" sin poder cobrarlo es mentir, y con la
  // activación self-serve el "Pro" sale gratis.
  //
  // TODO(cuentas): al crear el producto en Play/App Store, esto se enciende solo.
  const activarSelfServe = () => {
    api
      .activatePro()
      .then((u) => {
        Alert.alert("¡Ya sos Pro! ✨", "Se destrabaron todos los límites. ¡A disfrutarlo!");
        onActivated(u);
      })
      .catch(() => Alert.alert("Ups", "No se pudo activar el plan. Probá de nuevo."));
  };

  if (leyendo) {
    return (
      <BottomSheet visible={visible} onClose={onClose}>
        <LegalDoc doc={leyendo} embedded onBack={() => setLeyendo(null)} />
      </BottomSheet>
    );
  }

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.head}>
        <Sparkles size={20} color={t.colors.accent} />
        <Text style={styles.title}>Recallyah Pro</Text>
        {offer.displayPrice ? (
          <Text style={styles.price}>
            {offer.displayPrice}
            <Text style={styles.priceUnit}>/mes</Text>
          </Text>
        ) : null}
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

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          onPress={disponible ? () => void comprar() : activarSelfServe}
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
            <Text style={styles.ctaText}>
              {disponible ? `Suscribirme por ${offer.displayPrice}/mes` : "Mejorar a Pro"}
            </Text>
          )}
        </Pressable>

        {/* Restaurar compras es OBLIGATORIO para Apple (3.1.1), y es la salida real
            de quien compró en otro teléfono o reinstaló la app. */}
        {disponible ? (
          <Pressable onPress={() => void restaurar()} disabled={busy} style={styles.later} hitSlop={6}>
            <Text style={styles.laterText}>Restaurar compras</Text>
          </Pressable>
        ) : null}

        {/* Links legales visibles en la pantalla de compra (los exigen las dos tiendas). */}
        <View style={styles.legalRow}>
          <Text style={styles.legalLink} onPress={() => setLeyendo("terminos")}>
            Términos
          </Text>
          <Text style={styles.legalSep}>·</Text>
          <Text style={styles.legalLink} onPress={() => setLeyendo("privacidad")}>
            Privacidad
          </Text>
        </View>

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
    // Botón flotante a la izquierda del asistente (que está en right:14, w:42).
    // Calca el .pro-fab del web: mismo lugar, mismo tamaño, mismo aro arcoíris.
    fab: {
      position: "absolute",
      right: 64,
      width: FAB_W,
      height: FAB_H,
      borderRadius: FAB_R,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden", // recorta el gradiente girando → queda como borde
      zIndex: 35,
      ...t.shadow.card,
      elevation: 8,
    },
    fabPressed: { transform: [{ scale: 0.97 }] }, // igual que .pro-fab:active
    // El cuadrado del gradiente: más grande que el botón para que al girar no
    // deje esquinas vacías. Centrado sobre el botón.
    fabSpin: {
      position: "absolute",
      width: GRAD,
      height: GRAD,
      left: (FAB_W - GRAD) / 2,
      top: (FAB_H - GRAD) / 2,
    },
    fabInner: {
      position: "absolute",
      left: BORDER,
      right: BORDER,
      top: BORDER,
      bottom: BORDER,
      borderRadius: FAB_R - BORDER,
      backgroundColor: t.colors.surface,
    },
    fabText: { fontSize: 13, fontFamily: brandFonts.h800, color: t.colors.text },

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
    error: {
      fontSize: 13,
      fontFamily: brandFonts.body600,
      color: t.colors.dangerText,
      textAlign: "center",
      marginTop: 12,
    },
    legalRow: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
      marginTop: 10,
    },
    legalLink: { fontSize: 12, fontFamily: brandFonts.body600, color: t.colors.textSoft },
    legalSep: { fontSize: 12, color: t.colors.textFaint },
    later: { alignSelf: "center", marginTop: 12, paddingVertical: 6 },
    laterText: { fontSize: 14, fontFamily: brandFonts.body600, color: t.colors.textSoft },
  });
