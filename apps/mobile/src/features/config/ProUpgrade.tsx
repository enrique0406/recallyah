import { FREE_STEPS_PER_ROUTINE } from "../routines/steps";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Check, Lock, Sparkles, X } from "lucide-react-native";
import Svg, { Defs, LinearGradient as SvgGradient, Rect, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import type { AuthUser } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { useAuth } from "../../auth/AuthContext";
import { LegalDoc, type DocId } from "../legal/LegalDoc";
import { usePro, type ProCompra } from "./purchases";
import {
  FREE_LIMITS,
  FREE_KIND_LIMITS,
  MAX_TAGS_PRO,
  PRO_AI_DAILY,
  useProModal,
  type ProReason,
} from "./pro";

// Las dos listas dicen el MISMO número para lo mismo, en el mismo orden: así el
// beneficio se lee de un vistazo (15 → sin tope · 5 → 12 · 3 → 100 · 50 → sin tope).
// Claves de traducción (no texto): se resuelven en ProSheetBody con `tr()`.
// Oscar (16 oct): las listas dicen lo que hay HOY — cupo por tipo y mini hábitos.
const FREE_KEYS = [
  "pro.planes.f.rutinas",
  "pro.planes.f.habitos",
  "pro.planes.f.eventos",
  "pro.planes.f.mini",
  "pro.free.etiquetas",
  "pro.free.iaPorDia",
  "pro.free.dictado",
  "pro.compartidoLista",
];

// NADA de "skins exclusivos" ni "gecko a tope": el gecko, las rachas y los skins
// se ganan con HÁBITOS, no se compran (no es pay-to-win). Pro solo levanta topes
// de uso. Y las etiquetas no son "ilimitadas": el color es único por tag en la DB,
// así que el techo real es la paleta (12).
const PRO_KEYS = [
  "pro.planes.p.rutinas",
  "pro.planes.p.habitos",
  "pro.planes.p.eventos",
  "pro.planes.p.mini",
  "pro.pro.etiquetas",
  "pro.pro.iaPorDia",
  "pro.pro.dictado",
  "pro.compartidoLista",
];

// Aviso de tope: solo cuando la hoja se abrió porque el usuario CHOCÓ un límite.
// Claves de traducción de título/cuerpo por motivo, resueltas con `tr()`.
const LIMIT_KEYS: Record<Exclude<ProReason, null>, { title: string; body: string }> = {
  events: { title: "pro.limite.eventosTitulo", body: "pro.limite.eventosCuerpo" },
  tags: { title: "pro.limite.etiquetasTitulo", body: "pro.limite.etiquetasCuerpo" },
  ai: { title: "pro.limite.iaTitulo", body: "pro.limite.iaCuerpo" },
  aiDaily: { title: "pro.limite.iaDiariaTitulo", body: "pro.limite.iaDiariaCuerpo" },
  frozen: { title: "pro.limite.congeladoTitulo", body: "pro.limite.congeladoCuerpo" },
  routine: { title: "rutina.limites.routine", body: "pro.limite.eventosCuerpo" },
  habit: { title: "rutina.limites.habit", body: "pro.limite.eventosCuerpo" },
  event: { title: "rutina.limites.event", body: "pro.limite.eventosCuerpo" },
  steps: { title: "rutina.limiteGratis", body: "pro.limite.eventosCuerpo" },
};

// La hoja que muestra qué incluye el plan y lo activa. Se oculta si ya sos Pro.
// Se monta una vez en el layout RAÍZ (app/_layout.tsx), hermana del <Stack>
// entero — no de una pantalla en particular. `showPro(...)` se puede llamar
// desde cualquier pantalla, incluidas las que se apilan ENCIMA de (tabs) (p.ej.
// /tienda): montada adentro de (tabs), el <Modal> de esta hoja quedaba detrás
// de esa pantalla apilada y no se veía hasta volver a (tabs).
//
// EL BOTÓN FLOTANTE SE RETIRÓ (igual que en la web): Pro pasó a vivir DENTRO de
// la tienda, que es donde uno espera encontrar lo que se compra, y ese hueco
// (right: 64) lo ocupa ahora el HUD de monedas. Nadie queda sin camino a Pro —
// la tarjeta de la tienda abre esta misma hoja, y Ajustes ya tenía su sección.
//
// La hoja nunca dependió del botón: vive en el store `useProModal`, así que
// cualquier gate de límite (crear evento #16, etiqueta #6, dictado largo) la
// abre con showPro(motivo) y aparece con el aviso de tope arriba. El botón era
// solo una entrada más.
export function ProUpgrade() {
  const { user, setUser } = useAuth();
  const { open, reason, hide } = useProModal();

  if (user?.isPro) return null; // ya es Pro: nada que ofrecer (y no hay topes)

  return (
    <ProSheet
      visible={open}
      reason={reason}
      onClose={hide}
      onActivated={(u) => {
        setUser(u);
        hide();
      }}
    />
  );
}

interface SheetProps {
  visible: boolean;
  reason: ProReason;
  onClose: () => void;
  onActivated: (u: AuthUser) => void;
}

// `usePro` (RevenueCat) está diseñado para no romper: sin API key, sin módulo
// nativo o con cualquier error del SDK se degrada a "no disponible" (la hoja
// muestra Pro sin precio ni botón). Por eso ya no hace falta el split
// con/sin-tienda que existía por el crash de `expo-iap`.
function ProSheet(props: SheetProps) {
  return <ProSheetBody {...props} pro={usePro()} />;
}

function ProSheetBody({
  visible,
  reason,
  onClose,
  onActivated,
  pro,
}: SheetProps & { pro: ProCompra }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const [proSize, setProSize] = useState({ w: 0, h: 0 });
  const { disponible, offer, busy, error, comprar, restaurar } = pro;
  const limitKeys = reason ? LIMIT_KEYS[reason] : null;
  const limit = limitKeys
    ? {
        title: tr(limitKeys.title, {
          count:
            reason === "steps"
              ? FREE_STEPS_PER_ROUTINE
              : reason === "routine" || reason === "habit" || reason === "event"
                ? FREE_KIND_LIMITS[reason]
                : undefined,
          events: FREE_LIMITS.events,
          tags: FREE_LIMITS.tags,
          maxTagsPro: MAX_TAGS_PRO,
          aiWords: FREE_LIMITS.aiWords,
          aiPerMonth: FREE_LIMITS.aiPerMonth,
          proAiDaily: PRO_AI_DAILY,
        }),
        body: tr(limitKeys.body, {
          events: FREE_LIMITS.events,
          tags: FREE_LIMITS.tags,
          maxTagsPro: MAX_TAGS_PRO,
          aiWords: FREE_LIMITS.aiWords,
          aiPerMonth: FREE_LIMITS.aiPerMonth,
          proAiDaily: PRO_AI_DAILY,
        }),
      }
    : null;
  const freeN: Record<string, number> = {
    "pro.planes.f.rutinas": FREE_KIND_LIMITS.routine,
    "pro.planes.f.habitos": FREE_KIND_LIMITS.habit,
    "pro.planes.f.eventos": FREE_KIND_LIMITS.event,
    "pro.planes.f.mini": FREE_STEPS_PER_ROUTINE,
  };
  const freeFeatures = FREE_KEYS.map((key) =>
    tr(key, {
      n: freeN[key],
      events: FREE_LIMITS.events,
      tags: FREE_LIMITS.tags,
      aiPerMonth: FREE_LIMITS.aiPerMonth,
      aiWords: FREE_LIMITS.aiWords,
    }),
  );
  const proFeatures = PRO_KEYS.map((key) =>
    tr(key, { maxTagsPro: MAX_TAGS_PRO, proAiDaily: PRO_AI_DAILY }),
  );
  // Los legales se leen DENTRO de la hoja: sacar al usuario al navegador en medio
  // de una compra es la forma más rápida de perder la compra.
  const [leyendo, setLeyendo] = useState<DocId | null>(null);

  // Sin producto en la tienda (o sin módulo nativo), NO se puede comprar. Antes acá
  // había una activación self-serve que prendía Pro GRATIS: se fue, junto con el
  // endpoint (`POST /auth/pro` quedó apagado). Un botón que regala el producto que
  // estamos por cobrar no puede quedar en el binario que sube a la tienda.
  //
  // TODO(cuentas): al crear el producto en Play/App Store, el botón de compra se
  // enciende solo (la tienda devuelve el precio y `disponible` pasa a true).

  // Oscar (16 oct): pantalla COMPLETA con los dos planes — Gratis arriba y Pro
  // abajo, con borde de colores para que se note que es premium, y el botón
  // de actualizar dentro de la tarjeta Pro.
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom }]}>
        {leyendo ? (
          <LegalDoc doc={leyendo} embedded onBack={() => setLeyendo(null)} />
        ) : (
          <>
            <View style={styles.top}>
              <Text style={styles.screenTitle}>{tr("pro.planes.titulo")}</Text>
              <Pressable onPress={onClose} hitSlop={12} style={styles.close} accessibilityRole="button" accessibilityLabel={tr("common.cerrar")}>
                <X size={22} color={t.colors.text} />
              </Pressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
              {limit ? (
                <View style={styles.limitCard}>
                  <Lock size={18} color={t.colors.accentText} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.limitTitle}>{limit.title}</Text>
                    <Text style={styles.limitBody}>{limit.body}</Text>
                  </View>
                </View>
              ) : null}

              {/* GRATIS */}
              <View style={styles.freeCard}>
                <View style={styles.planHead}>
                  <Text style={styles.planName}>{tr("pro.planes.gratis")}</Text>
                  <View style={styles.currentChip}>
                    <Text style={styles.currentChipTxt}>{tr("pro.planes.actual")}</Text>
                  </View>
                </View>
                {freeFeatures.map((f) => (
                  <Row key={f} text={f} styles={styles} t={t} />
                ))}
              </View>

              {/* PRO: borde degradado (fondo de colores detrás + tarjeta 3px adentro) */}
              <View style={styles.proWrap} onLayout={(e) => setProSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
                {/* Medido en píxeles: con width/height en % el SVG no cubría los
                    bordes de la derecha y de abajo en Android (se veían cortados). */}
                <Svg style={StyleSheet.absoluteFill} width={proSize.w} height={proSize.h}>
                  <Defs>
                    <SvgGradient id="proBorder" x1="0" y1="0" x2="1" y2="1">
                      <Stop offset="0" stopColor="#F2B705" />
                      <Stop offset="0.35" stopColor="#FF6FA5" />
                      <Stop offset="0.7" stopColor="#8B5CF6" />
                      <Stop offset="1" stopColor="#38BDF8" />
                    </SvgGradient>
                  </Defs>
                  <Rect x={0} y={0} width={proSize.w} height={proSize.h} fill="url(#proBorder)" />
                </Svg>
                <View style={styles.proCard}>
                  <View style={styles.premium}>
                    <Sparkles size={12} color="#FFFFFF" />
                    <Text style={styles.premiumTxt}>{tr("pro.planes.premium")}</Text>
                  </View>
                  <View style={styles.planHead}>
                    <Text style={[styles.planName, styles.planNamePro]}>Recallyah {tr("pro.planes.pro")}</Text>
                    {offer.displayPrice ? (
                      <Text style={styles.price}>
                        {offer.displayPrice}
                        <Text style={styles.priceUnit}>{tr("pro.porMes")}</Text>
                      </Text>
                    ) : null}
                  </View>
                  {proFeatures.map((f) => (
                    <Row key={f} text={f} on styles={styles} t={t} />
                  ))}

                  {error ? <Text style={styles.error}>{error}</Text> : null}

                  <Pressable
                    onPress={disponible ? () => void comprar() : undefined}
                    disabled={busy || !disponible}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.cta,
                      pressed && !busy && disponible && styles.ctaPressed,
                      (busy || !disponible) && { opacity: 0.7 },
                    ]}
                  >
                    {busy ? (
                      <ActivityIndicator color="#2B1D2E" />
                    ) : (
                      <Text style={styles.ctaText}>{disponible ? tr("pro.planes.actualizar") : tr("store.proximamenteTitulo")}</Text>
                    )}
                  </Pressable>

                  {/* Restaurar compras es OBLIGATORIO para Apple (3.1.1). */}
                  {disponible ? (
                    <Pressable onPress={() => void restaurar()} disabled={busy} style={styles.later} hitSlop={6}>
                      <Text style={styles.laterText}>{tr("pro.restaurarCompras")}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              <Text style={styles.note}>{tr("pro.nota")}</Text>

              {/* Links legales visibles en la pantalla de compra (los exigen las dos tiendas). */}
              <View style={styles.legalRow}>
                <Text style={styles.legalLink} onPress={() => setLeyendo("terminos")}>
                  {tr("ajustes.legal.terminos")}
                </Text>
                <Text style={styles.legalSep}>·</Text>
                <Text style={styles.legalLink} onPress={() => setLeyendo("privacidad")}>
                  {tr("pro.privacidad")}
                </Text>
              </View>

              <Pressable onPress={onClose} style={styles.later} hitSlop={6}>
                <Text style={styles.laterText}>{tr("pro.quizasDespues")}</Text>
              </Pressable>
            </ScrollView>
          </>
        )}
      </View>
    </Modal>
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
    // Pantalla completa de planes
    screen: { flex: 1, backgroundColor: t.colors.bg },
    top: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: 16, paddingVertical: 8 },
    screenTitle: { fontSize: 20, fontFamily: brandFonts.h800, color: t.colors.text },
    close: { position: "absolute", right: 16 },
    scroll: { paddingHorizontal: 16, paddingBottom: 32, gap: 14 },
    freeCard: {
      backgroundColor: t.colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      padding: 16,
    },
    proWrap: { borderRadius: 22, padding: 3, overflow: "hidden", marginTop: 10 },
    proCard: { backgroundColor: t.colors.surface, borderRadius: 19, padding: 16, paddingTop: 22 },
    premium: {
      position: "absolute",
      top: 0,
      alignSelf: "center",
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "#8B5CF6",
      borderBottomLeftRadius: 10,
      borderBottomRightRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 3,
    },
    premiumTxt: { fontSize: 11, fontFamily: brandFonts.h800, letterSpacing: 1.2, color: "#FFFFFF" },
    planHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
    planName: { flex: 1, fontSize: 20, fontFamily: brandFonts.h800, color: t.colors.text },
    planNamePro: { color: "#8B5CF6" },
    currentChip: { backgroundColor: t.colors.surface2, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
    currentChipTxt: { fontSize: 12, fontFamily: brandFonts.h700, color: t.colors.textSoft },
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
      marginTop: 16,
      height: 52,
      borderRadius: 999,
      backgroundColor: "#F2B705",
      borderBottomWidth: 4,
      borderBottomColor: "#C99400",
      alignItems: "center",
      justifyContent: "center",
    },
    ctaPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
    ctaText: { fontSize: 16, fontFamily: brandFonts.h800, color: "#2B1D2E" },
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
