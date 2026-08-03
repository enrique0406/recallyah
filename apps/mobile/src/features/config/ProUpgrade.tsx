import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Check, Lock, Sparkles } from "lucide-react-native";
import { useTranslation } from "react-i18next";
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
// Claves de traducción (no texto): se resuelven en ProSheetBody con `tr()`.
const FREE_KEYS = [
  "pro.free.eventos",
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
  "pro.pro.eventos",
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
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { disponible, offer, busy, error, comprar, restaurar } = pro;
  const limitKeys = reason ? LIMIT_KEYS[reason] : null;
  const limit = limitKeys
    ? {
        title: tr(limitKeys.title, {
          events: FREE_LIMITS.events,
          tags: FREE_LIMITS.tags,
          maxTagsPro: MAX_TAGS_PRO,
          aiWords: FREE_LIMITS.aiWords,
          aiPerDay: FREE_LIMITS.aiPerDay,
          proAiDaily: PRO_AI_DAILY,
        }),
        body: tr(limitKeys.body, {
          events: FREE_LIMITS.events,
          tags: FREE_LIMITS.tags,
          maxTagsPro: MAX_TAGS_PRO,
          aiWords: FREE_LIMITS.aiWords,
          aiPerDay: FREE_LIMITS.aiPerDay,
          proAiDaily: PRO_AI_DAILY,
        }),
      }
    : null;
  const freeFeatures = FREE_KEYS.map((key) =>
    tr(key, {
      events: FREE_LIMITS.events,
      tags: FREE_LIMITS.tags,
      aiPerDay: FREE_LIMITS.aiPerDay,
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
            <Text style={styles.priceUnit}>{tr("pro.porMes")}</Text>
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

        <Text style={styles.planLabel}>{tr("pro.planLabelPro")}</Text>
        {proFeatures.map((f) => (
          <Row key={f} text={f} on styles={styles} t={t} />
        ))}

        <Text style={[styles.planLabel, { marginTop: 16 }]}>{tr("pro.planLabelGratis")}</Text>
        {freeFeatures.map((f) => (
          <Row key={f} text={f} styles={styles} t={t} />
        ))}

        <Text style={styles.note}>{tr("pro.nota")}</Text>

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
            <ActivityIndicator color={t.colors.onAccent} />
          ) : (
            <Text style={styles.ctaText}>
              {disponible ? tr("pro.suscribirme", { precio: offer.displayPrice }) : tr("store.proximamenteTitulo")}
            </Text>
          )}
        </Pressable>

        {/* Restaurar compras es OBLIGATORIO para Apple (3.1.1), y es la salida real
            de quien compró en otro teléfono o reinstaló la app. */}
        {disponible ? (
          <Pressable onPress={() => void restaurar()} disabled={busy} style={styles.later} hitSlop={6}>
            <Text style={styles.laterText}>{tr("pro.restaurarCompras")}</Text>
          </Pressable>
        ) : null}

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
