import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Sparkles } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { BottomSheet } from "../../shell/BottomSheet";
import { LegalDoc } from "../legal/LegalDoc";
import { useAiConsent } from "./consent";

// Consentimiento para el asistente de IA. Apple 5.1.2(i) exige pedirlo explícito
// ANTES de mandar contenido del usuario a un tercero.
//
// El copy dice "proveedor externo de IA", no "OpenAI", a propósito: la marca
// concreta se declara en la Política de Privacidad (linkeada acá) y en los
// formularios de las tiendas. Eso cumple la regla sin meter la marca de otro en
// nuestra interfaz.
export function AiConsentSheet({
  visible,
  onClose,
  onAccepted,
}: {
  visible: boolean;
  onClose: () => void;
  onAccepted: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { setConsent } = useAiConsent();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Leer la política NO cancela el consentimiento: se cambia lo que muestra la
  // hoja, sin cerrarla. Al volver, el usuario sigue teniendo que decidir — que es
  // justo el punto de haber leído la política.
  const [leyendo, setLeyendo] = useState(false);

  const aceptar = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const ok = await setConsent(true);
    setBusy(false);
    if (!ok) {
      // No abrimos el asistente: el consentimiento vive en el SERVIDOR, y si no
      // quedó guardado, /ai/extract va a responder 403 igual. Mentirle al usuario
      // acá solo mueve el error dos pantallas más adelante.
      setError("No pudimos guardar tu respuesta. Revisá la conexión.");
      return;
    }
    onAccepted();
  };

  if (leyendo) {
    return (
      <BottomSheet visible={visible} onClose={onClose}>
        <LegalDoc doc="privacidad" embedded onBack={() => setLeyendo(false)} />
      </BottomSheet>
    );
  }

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.wrap}>
        <View style={styles.icon}>
          <Sparkles size={28} color={t.colors.accentText} />
        </View>

        <Text style={styles.title}>Antes de usar el asistente</Text>

        <Text style={styles.body}>
          Para crear tus hábitos con inteligencia artificial, lo que escribís o dictás se envía de
          forma segura a un proveedor externo de IA que lo procesa por nosotros. No se usa para
          publicidad ni se vende. Podés cambiar esto cuando querás en Ajustes.
        </Text>

        <Text style={styles.hint}>
          Más detalles en nuestra{" "}
          <Text style={styles.link} onPress={() => setLeyendo(true)}>
            Política de Privacidad
          </Text>
          .
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={styles.primary}
          onPress={aceptar}
          disabled={busy}
          accessibilityRole="button"
        >
          {busy ? (
            <ActivityIndicator color={t.colors.onAccent} size="small" />
          ) : (
            <Text style={styles.primaryText}>Aceptar y continuar</Text>
          )}
        </Pressable>

        <Pressable style={styles.ghost} onPress={onClose} accessibilityRole="button">
          <Text style={styles.ghostText}>Ahora no</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { padding: t.spacing.xl, gap: t.spacing.md, alignItems: "center" },
    icon: {
      width: 56,
      height: 56,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: t.spacing.xs,
    },
    title: {
      fontSize: 20,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      textAlign: "center",
      lineHeight: 27,
    },
    body: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
      textAlign: "center",
      lineHeight: 21,
    },
    hint: {
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      textAlign: "center",
      lineHeight: 19,
    },
    link: { fontFamily: brandFonts.h700, color: t.colors.accentText },
    error: {
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body600,
      color: t.colors.dangerText,
      textAlign: "center",
    },
    primary: {
      alignSelf: "stretch",
      height: 50,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.accent,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.accentDeep,
      alignItems: "center",
      justifyContent: "center",
      marginTop: t.spacing.sm,
    },
    primaryText: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h700,
      color: t.colors.onAccent,
    },
    ghost: { paddingVertical: t.spacing.md },
    ghostText: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.h700,
      color: t.colors.textFaint,
    },
  });
