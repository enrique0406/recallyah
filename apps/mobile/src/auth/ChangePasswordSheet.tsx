import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ApiError } from "@recallyah/api-client";
import { BottomSheet } from "../shell/BottomSheet";
import { api } from "../lib/api";
import { useTheme, type Theme } from "../theme/useTheme";
import { brandFonts } from "../theme/fonts";

// Cambiar contraseña desde dentro de la app (con sesión). Exige la actual y pide
// repetir la nueva para evitar quedar afuera por un typo. El backend rota el
// token; el api-client ya reemplaza el Bearer, así que la sesión sigue viva.
export function ChangePasswordSheet({
  visible,
  onClose,
  onDone,
}: {
  visible: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setCurrent("");
    setNext("");
    setConfirm("");
    setError("");
    setSaving(false);
  }, [visible]);

  async function submit() {
    setError("");
    if (!current || !next || !confirm) {
      setError(tr("auth.cambiarContrasena.completarCampos"));
      return;
    }
    if (next.length < 8) {
      setError(tr("auth.errores.contrasenaCorta"));
      return;
    }
    if (next !== confirm) {
      setError(tr("auth.cambiarContrasena.noCoinciden"));
      return;
    }
    if (next === current) {
      setError(tr("auth.cambiarContrasena.debeSerDistinta"));
      return;
    }
    setSaving(true);
    try {
      await api.changePassword(current, next);
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr("auth.cambiarContrasena.errorGenerico"));
      setSaving(false);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.head}>
        <Text style={styles.title}>{tr("ajustes.cuenta.cambiarContrasena").toUpperCase()}</Text>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.body}
      >
        <PasswordField
          label={tr("auth.cambiarContrasena.actual")}
          value={current}
          onChangeText={setCurrent}
          autoComplete="current-password"
          textContentType="password"
          autoFocus
          t={t}
          styles={styles}
        />
        <PasswordField
          label={tr("auth.cambiarContrasena.nueva")}
          value={next}
          onChangeText={setNext}
          autoComplete="new-password"
          textContentType="newPassword"
          t={t}
          styles={styles}
        />
        <PasswordField
          label={tr("auth.cambiarContrasena.repetirNueva")}
          value={confirm}
          onChangeText={setConfirm}
          autoComplete="new-password"
          textContentType="newPassword"
          onSubmitEditing={submit}
          returnKeyType="go"
          t={t}
          styles={styles}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          onPress={submit}
          disabled={saving}
          accessibilityRole="button"
          accessibilityState={{ disabled: saving, busy: saving }}
          style={({ pressed }) => [
            styles.save,
            pressed && !saving && styles.savePressed,
            saving && styles.saveDisabled,
          ]}
        >
          {saving ? (
            <ActivityIndicator color={t.colors.onAccent} />
          ) : (
            <Text style={styles.saveText}>{tr("common.guardar")}</Text>
          )}
        </Pressable>
      </ScrollView>
    </BottomSheet>
  );
}

// Campo de contraseña con ojito para mostrar/ocultar. Cada campo revela lo suyo.
function PasswordField({
  label,
  value,
  onChangeText,
  autoComplete,
  textContentType,
  autoFocus,
  onSubmitEditing,
  returnKeyType,
  t,
  styles,
}: {
  label: string;
  value: string;
  onChangeText: (s: string) => void;
  autoComplete: "current-password" | "new-password";
  textContentType: "password" | "newPassword";
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
  returnKeyType?: "go" | "done";
  t: Theme;
  styles: ReturnType<typeof makeStyles>;
}) {
  const [show, setShow] = useState(false);
  const [focused, setFocused] = useState(false);
  const { t: tr } = useTranslation();

  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, focused && styles.inputWrapFocused]}>
        <TextInput
          style={styles.inputInner}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={autoComplete}
          textContentType={textContentType}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmitEditing}
          returnKeyType={returnKeyType}
          autoFocus={autoFocus}
        />
        <Pressable
          onPress={() => setShow((s) => !s)}
          hitSlop={10}
          style={styles.eyeBtn}
          accessibilityRole="button"
          accessibilityLabel={show ? tr("auth.ocultarContrasena") : tr("auth.mostrarContrasena")}
        >
          {show ? (
            <EyeOff size={20} color={t.colors.textFaint} />
          ) : (
            <Eye size={20} color={t.colors.textFaint} />
          )}
        </Pressable>
      </View>
    </>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    head: { marginBottom: 6 },
    title: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      letterSpacing: 0.5,
      color: t.colors.textFaint,
    },
    body: { maxHeight: 420 },
    label: {
      fontSize: 14,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
      marginTop: 14,
      marginBottom: 6,
    },
    inputWrap: {
      flexDirection: "row",
      alignItems: "center",
      height: 48,
      borderWidth: 1.5,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.surface2,
      paddingHorizontal: 14,
    },
    inputWrapFocused: { borderColor: t.colors.accent },
    inputInner: {
      flex: 1,
      fontSize: 16,
      fontFamily: brandFonts.body,
      color: t.colors.text,
      paddingVertical: 0,
    },
    eyeBtn: { paddingLeft: 10 },
    error: {
      marginTop: 12,
      fontSize: 13,
      fontFamily: brandFonts.body600,
      color: t.colors.dangerText,
    },
    save: {
      height: 50,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.accent,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.accentDeep,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 20,
    },
    savePressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
    saveDisabled: { opacity: 0.6 },
    saveText: { fontSize: 16, fontFamily: brandFonts.h800, color: t.colors.onAccent },
  });
