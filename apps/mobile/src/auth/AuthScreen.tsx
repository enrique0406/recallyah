import { useEffect, useMemo, useRef, useState } from "react";
import {
  findNodeHandle,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeSyntheticEvent,
  type TargetedEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError } from "@recallyah/api-client";
import { Brand, Button, Checkbox, SegmentedTabs, TextField } from "../components";
import type { SegmentOption } from "../components";
import { useAuth } from "./AuthContext";
import { api } from "../lib/api";
import { useTheme, type Theme } from "../theme/useTheme";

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
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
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

  // --- Teclado: mantener el input enfocado visible sobre el teclado ---------
  // En iOS lo resuelve `automaticallyAdjustKeyboardInsets` del ScrollView; en
  // Android (con windowSoftInputMode=adjustResize) hacemos scroll manual del
  // input enfocado usando el ScrollResponder. Lo disparamos en `keyboardDidShow`
  // (ya se conoce el alto real del teclado) y también al enfocar otro campo con
  // el teclado ya abierto. `focusedNode` recuerda el último input tocado.
  const scrollRef = useRef<ScrollView>(null);
  const focusedNode = useRef<number | null>(null);

  const scrollFocusedIntoView = () => {
    // iOS ya lo maneja con automaticallyAdjustKeyboardInsets; esto es para Android.
    if (Platform.OS !== "android") return;
    const node = focusedNode.current;
    if (node == null) return;
    const responder = scrollRef.current?.getScrollResponder?.();
    // Método del ScrollResponder no expuesto en los tipos públicos del ref.
    (
      responder as unknown as {
        scrollResponderScrollNativeHandleToKeyboard?: (
          node: number,
          offset: number,
          preventNegative: boolean,
        ) => void;
      } | undefined
    )?.scrollResponderScrollNativeHandleToKeyboard?.(node, 120, true);
  };

  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidShow", scrollFocusedIntoView);
    return () => sub.remove();
  }, []);

  const handleFieldFocus = (e: NativeSyntheticEvent<TargetedEvent>) => {
    // `e.target` es un host node (ReactNativeElement); findNodeHandle lo acepta
    // en runtime aunque sus tipos públicos pidan number/Component.
    focusedNode.current = findNodeHandle(e.target as never);
    // Si el teclado ya estaba abierto (cambio de campo), reposicionar ahora.
    scrollFocusedIntoView();
  };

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
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets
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
                    onFocus={handleFieldFocus}
                  />
                  <TextField
                    label="Apellido"
                    placeholder="Tu apellido (opcional)"
                    autoCapitalize="words"
                    autoComplete="name-family"
                    textContentType="familyName"
                    value={lastName}
                    onChangeText={setLastName}
                    onFocus={handleFieldFocus}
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
                onFocus={handleFieldFocus}
              />

              <TextField
                label="Contraseña"
                secureTextEntry
                autoCapitalize="none"
                autoComplete={isSignup ? "new-password" : "current-password"}
                textContentType={isSignup ? "newPassword" : "password"}
                value={password}
                onChangeText={setPassword}
                onFocus={handleFieldFocus}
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

      <PolicyModal visible={showPolicy} onClose={() => setShowPolicy(false)} />
    </SafeAreaView>
  );
}

// Modal de términos y privacidad, mismo copy que la web (PolicyModal).
function PolicyModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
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
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.policyCard}>
      <Text style={styles.policyCardTitle}>{title}</Text>
      <Text style={styles.policyCardText}>{children}</Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    flex: { flex: 1 },
    scroll: {
      flexGrow: 1,
      justifyContent: "center",
      padding: t.spacing.xl,
    },
    card: {
      gap: t.spacing.xl,
    },
    heading: { gap: t.spacing.xs },
    title: {
      fontSize: t.fontSize.title,
      fontWeight: t.fontWeight.bold,
      color: t.colors.text,
      letterSpacing: -0.3,
    },
    subtitle: {
      fontSize: t.fontSize.bodyLg,
      color: t.colors.textSoft,
    },
    form: { gap: t.spacing.lg },
    termsText: {
      fontSize: t.fontSize.small,
      color: t.colors.textSoft,
      lineHeight: 20,
    },
    link: {
      color: t.colors.accent,
      fontWeight: t.fontWeight.semibold,
    },
    error: {
      fontSize: t.fontSize.small,
      color: t.colors.dangerText,
    },
    // Modal
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.4)",
      justifyContent: "flex-end",
    },
    modalSheet: {
      maxHeight: "82%",
      backgroundColor: t.colors.surface,
      borderTopLeftRadius: t.radius.lg,
      borderTopRightRadius: t.radius.lg,
      paddingHorizontal: t.spacing.xl,
      paddingTop: t.spacing.lg,
      paddingBottom: t.spacing.xxl,
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: t.spacing.md,
    },
    modalTitle: {
      fontSize: t.fontSize.brand,
      fontWeight: t.fontWeight.bold,
      color: t.colors.text,
    },
    modalClose: {
      fontSize: t.fontSize.button,
      color: t.colors.textSoft,
    },
    modalBody: { gap: t.spacing.md, paddingBottom: t.spacing.md },
    modalSection: {
      fontSize: t.fontSize.body,
      fontWeight: t.fontWeight.bold,
      color: t.colors.textSoft,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginTop: t.spacing.sm,
    },
    policyCard: {
      backgroundColor: t.colors.surface2,
      borderRadius: t.radius.md,
      padding: t.spacing.lg,
      gap: t.spacing.xs,
    },
    policyCardTitle: {
      fontSize: t.fontSize.bodyLg,
      fontWeight: t.fontWeight.semibold,
      color: t.colors.text,
    },
    policyCardText: {
      fontSize: t.fontSize.small,
      color: t.colors.textSoft,
      lineHeight: 20,
    },
  });
