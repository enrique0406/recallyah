import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError } from "@recallyah/api-client";
import { Brand, Button, Checkbox, SegmentedTabs, TextField } from "../components";
import type { SegmentOption } from "../components";
import { useAuth } from "./AuthContext";
import { api } from "../lib/api";
import {
  colors,
  fontSize,
  fontWeight,
  radius,
  spacing,
} from "../theme/tokens";

type Mode = "login" | "register";

const TABS: SegmentOption<Mode>[] = [
  { key: "login", label: "Iniciar sesión" },
  { key: "register", label: "Crear cuenta" },
];

// Espejo del manejo de errores de la web (AuthScreen.tsx): mensaje del backend
// (ApiError) o de validación local (ZodError, detectado por forma para no
// depender de importar zod aquí); cualquier otra cosa, un genérico de red.
function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err && typeof err === "object" && (err as { name?: string }).name === "ZodError") {
    const issues = (err as { issues?: { message?: string }[] }).issues;
    return issues?.[0]?.message ?? "Revisá los datos ingresados.";
  }
  if (err instanceof Error && err.message) return err.message;
  return "No se pudo conectar. Probá de nuevo.";
}

// Pantalla de autenticación nativa, con paridad visual con la web pero en el
// sistema claro+navy de la app (NO la piel oscura+dorada del login web).
// Email + contraseña contra el backend; términos solo al registrarse.
export function AuthScreen({ initialMode }: { initialMode: Mode }) {
  const { setUser } = useAuth();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isSignup = mode === "register";

  const switchMode = (next: Mode) => {
    setMode(next);
    setError("");
  };

  async function submit() {
    setError("");
    if (isSignup && !acceptedTerms) {
      setError("Tenés que aceptar los términos y la privacidad para registrarte.");
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError("Completá correo y contraseña.");
      return;
    }
    if (isSignup && password.length < 8) {
      setError("La contraseña necesita al menos 8 caracteres.");
      return;
    }

    setLoading(true);
    try {
      if (isSignup) {
        const name =
          [firstName, lastName].map((s) => s.trim()).filter(Boolean).join(" ") ||
          undefined;
        const user = await api.register({ email: cleanEmail, password, name });
        setUser(user);
      } else {
        const user = await api.login({ email: cleanEmail, password });
        setUser(user);
      }
      // En éxito, AuthProvider (useProtectedRoute) redirige a /home.
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <Brand />

            <View style={styles.heading}>
              <Text style={styles.title}>
                {isSignup ? "Creá tu cuenta" : "Entrá a tu cuenta"}
              </Text>
              <Text style={styles.subtitle}>
                Rutinas, hábitos y notas. Sin fricción.
              </Text>
            </View>

            <SegmentedTabs value={mode} options={TABS} onChange={switchMode} />

            <View style={styles.form}>
              {isSignup && (
                <>
                  <TextField
                    label="Nombre"
                    placeholder="Tu nombre"
                    autoCapitalize="words"
                    autoComplete="name-given"
                    textContentType="givenName"
                    value={firstName}
                    onChangeText={setFirstName}
                  />
                  <TextField
                    label="Apellido"
                    placeholder="Tu apellido (opcional)"
                    autoCapitalize="words"
                    autoComplete="name-family"
                    textContentType="familyName"
                    value={lastName}
                    onChangeText={setLastName}
                  />
                </>
              )}

              <TextField
                label="Correo"
                placeholder="vos@correo.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                value={email}
                onChangeText={setEmail}
              />

              <TextField
                label="Contraseña"
                secureTextEntry
                autoCapitalize="none"
                autoComplete={isSignup ? "new-password" : "current-password"}
                textContentType={isSignup ? "newPassword" : "password"}
                value={password}
                onChangeText={setPassword}
                onSubmitEditing={submit}
                returnKeyType="go"
              />

              {isSignup && (
                <Checkbox checked={acceptedTerms} onChange={setAcceptedTerms}>
                  <Text style={styles.termsText}>
                    Acepto los{" "}
                    <Text style={styles.link} onPress={() => setShowPolicy(true)}>
                      términos
                    </Text>{" "}
                    y la{" "}
                    <Text style={styles.link} onPress={() => setShowPolicy(true)}>
                      política de privacidad
                    </Text>
                    .
                  </Text>
                </Checkbox>
              )}

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Button
                title={isSignup ? "Crear cuenta" : "Entrar"}
                loading={loading}
                onPress={submit}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <PolicyModal visible={showPolicy} onClose={() => setShowPolicy(false)} />
    </SafeAreaView>
  );
}

// Modal de términos y privacidad, mismo copy que la web (PolicyModal).
function PolicyModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Términos y privacidad</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              hitSlop={10}
            >
              <Text style={styles.modalClose}>✕</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            <Text style={styles.modalSection}>Privacidad</Text>
            <PolicyCard title="Tus datos">
              Guardamos tus rutinas, hábitos y notas en tu cuenta para
              sincronizarlas entre dispositivos. No vendemos ni compartimos tu
              información con terceros.
            </PolicyCard>
            <PolicyCard title="Almacenamiento">
              Tu información se guarda en tu cuenta en el servidor. Recallyah
              necesita conexión a internet para funcionar.
            </PolicyCard>
            <Text style={styles.modalSection}>Términos de uso</Text>
            <PolicyCard title="Cuenta">
              Sos responsable de tu cuenta y del contenido que creás. Recallyah es
              una herramienta personal de organización, sin garantías.
            </PolicyCard>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function PolicyCard({ title, children }: { title: string; children: string }) {
  return (
    <View style={styles.policyCard}>
      <Text style={styles.policyCardTitle}>{title}</Text>
      <Text style={styles.policyCardText}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: spacing.xl,
  },
  card: {
    gap: spacing.xl,
  },
  heading: { gap: spacing.xs },
  title: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    color: colors.text,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: fontSize.subtitle,
    color: colors.textSoft,
  },
  form: { gap: spacing.lg },
  termsText: {
    fontSize: fontSize.small,
    color: colors.textSoft,
    lineHeight: 20,
  },
  link: {
    color: colors.accent,
    fontWeight: fontWeight.semibold,
  },
  error: {
    fontSize: fontSize.small,
    color: colors.dangerText,
  },
  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    maxHeight: "82%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontSize: fontSize.brand,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  modalClose: {
    fontSize: fontSize.button,
    color: colors.textSoft,
  },
  modalBody: { gap: spacing.md, paddingBottom: spacing.md },
  modalSection: {
    fontSize: fontSize.label,
    fontWeight: fontWeight.bold,
    color: colors.textSoft,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: spacing.sm,
  },
  policyCard: {
    backgroundColor: colors.surface2,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  policyCardTitle: {
    fontSize: fontSize.subtitle,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  policyCardText: {
    fontSize: fontSize.small,
    color: colors.textSoft,
    lineHeight: 20,
  },
});
