import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  findNodeHandle,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type NativeSyntheticEvent,
  type TargetedEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { ApiError } from "@recallyah/api-client";
import { useAuth } from "./AuthContext";
import { api } from "../lib/api";
import { brand } from "../theme/theme";
import { brandFonts, useBrandFonts } from "../theme/fonts";

type Mode = "login" | "register";

// Espejo del manejo de errores de la web: mensaje del backend (ApiError) o de
// validación local (ZodError por forma); cualquier otra cosa, genérico de red.
function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err && typeof err === "object" && (err as { name?: string }).name === "ZodError") {
    const issues = (err as { issues?: { message?: string }[] }).issues;
    return issues?.[0]?.message ?? "Revisá los datos ingresados.";
  }
  if (err instanceof Error && err.message) return err.message;
  return "No se pudo conectar. Probá de nuevo.";
}

// Pantalla de autenticación con la PIEL "sticker" del login web (coral/crema/
// dorado, DESIGN-TOKENS §10). Replica la variante MOBILE del web: fondo crema a
// pantalla completa (sin el split coral+video del desktop). Email + contraseña
// contra el backend; términos solo al registrarse.
export function AuthScreen({ initialMode }: { initialMode: Mode }) {
  const [fontsLoaded, fontError] = useBrandFonts();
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
  const [focused, setFocused] = useState<string | null>(null);

  // --- Teclado: mantener el input enfocado visible sobre el teclado ---------
  // iOS lo resuelve con automaticallyAdjustKeyboardInsets; Android (adjustResize)
  // hace scroll manual del input enfocado con el ScrollResponder, en
  // keyboardDidShow (ya se conoce el alto real) y al cambiar de campo.
  const scrollRef = useRef<ScrollView>(null);
  const focusedNode = useRef<number | null>(null);

  const scrollFocusedIntoView = () => {
    if (Platform.OS !== "android") return;
    const node = focusedNode.current;
    if (node == null) return;
    const responder = scrollRef.current?.getScrollResponder?.();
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

  const onFieldFocus = (field: string) => (e: NativeSyntheticEvent<TargetedEvent>) => {
    setFocused(field);
    focusedNode.current = findNodeHandle(e.target as never);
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
          [firstName, lastName].map((s) => s.trim()).filter(Boolean).join(" ") || undefined;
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

  const inputStyle = (field: string) => [
    styles.input,
    focused === field && styles.inputFocused,
  ];

  // Evita el flash system→Bricolage: mientras cargan las fuentes (bundleadas,
  // instantáneo) mostramos el fondo crema. En error, seguimos con fallback.
  if (!fontsLoaded && !fontError) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar style="dark" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets
      >
        <View style={styles.card}>
          {/* Marca */}
          <View style={styles.brand}>
            <View style={styles.brandLogo}>
              <Text style={styles.brandLogoGlyph}>🦎</Text>
            </View>
            <Text style={styles.brandName}>Recallyah</Text>
          </View>

          {/* Título + subtítulo */}
          <Text style={styles.title}>
            {isSignup ? "Creá tu cuenta" : "Entrá a tu cuenta"}
          </Text>
          <Text style={styles.subtitle}>Rutinas, hábitos y notas. Sin fricción.</Text>

          {/* Switch login / registro */}
          <View style={styles.switch} accessibilityRole="tablist">
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: !isSignup }}
              style={[styles.switchBtn, !isSignup && styles.switchBtnActive]}
              onPress={() => switchMode("login")}
            >
              <Text style={[styles.switchTxt, !isSignup && styles.switchTxtActive]}>
                Iniciar sesión
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: isSignup }}
              style={[styles.switchBtn, isSignup && styles.switchBtnActive]}
              onPress={() => switchMode("register")}
            >
              <Text style={[styles.switchTxt, isSignup && styles.switchTxtActive]}>
                Crear cuenta
              </Text>
            </Pressable>
          </View>

          {/* Términos: solo al registrarse */}
          {isSignup && (
            <Pressable
              style={styles.terms}
              onPress={() => setAcceptedTerms((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: acceptedTerms }}
              hitSlop={6}
            >
              <View style={[styles.checkbox, acceptedTerms && styles.checkboxOn]}>
                {acceptedTerms ? <Text style={styles.checkboxTick}>✓</Text> : null}
              </View>
              <Text style={styles.termsText}>
                Acepto los{" "}
                <Text style={styles.termsLink} onPress={() => setShowPolicy(true)}>
                  términos
                </Text>{" "}
                y la{" "}
                <Text style={styles.termsLink} onPress={() => setShowPolicy(true)}>
                  política de privacidad
                </Text>
                .
              </Text>
            </Pressable>
          )}

          {/* Campos */}
          <View style={styles.form}>
            {isSignup && (
              <>
                <Text style={styles.label}>Nombre</Text>
                <TextInput
                  style={inputStyle("firstName")}
                  placeholder="Tu nombre"
                  placeholderTextColor={brand.tintaFaint}
                  autoCapitalize="words"
                  autoComplete="name-given"
                  textContentType="givenName"
                  value={firstName}
                  onChangeText={setFirstName}
                  onFocus={onFieldFocus("firstName")}
                  onBlur={() => setFocused(null)}
                />
                <Text style={styles.label}>Apellido</Text>
                <TextInput
                  style={inputStyle("lastName")}
                  placeholder="Tu apellido (opcional)"
                  placeholderTextColor={brand.tintaFaint}
                  autoCapitalize="words"
                  autoComplete="name-family"
                  textContentType="familyName"
                  value={lastName}
                  onChangeText={setLastName}
                  onFocus={onFieldFocus("lastName")}
                  onBlur={() => setFocused(null)}
                />
              </>
            )}

            <Text style={styles.label}>Correo</Text>
            <TextInput
              style={inputStyle("email")}
              placeholder="vos@correo.com"
              placeholderTextColor={brand.tintaFaint}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              value={email}
              onChangeText={setEmail}
              onFocus={onFieldFocus("email")}
              onBlur={() => setFocused(null)}
            />

            <Text style={styles.label}>Contraseña</Text>
            <TextInput
              style={inputStyle("password")}
              secureTextEntry
              autoCapitalize="none"
              autoComplete={isSignup ? "new-password" : "current-password"}
              textContentType={isSignup ? "newPassword" : "password"}
              value={password}
              onChangeText={setPassword}
              onFocus={onFieldFocus("password")}
              onBlur={() => setFocused(null)}
              onSubmitEditing={submit}
              returnKeyType="go"
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: loading, busy: loading }}
              disabled={loading}
              onPress={submit}
              style={({ pressed }) => [
                styles.submit,
                pressed && !loading && styles.submitPressed,
                loading && styles.submitDisabled,
              ]}
            >
              {loading ? (
                <ActivityIndicator color={brand.tinta} />
              ) : (
                <Text style={styles.submitTxt}>
                  {isSignup ? "Crear cuenta" : "Entrar"}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <PolicyModal visible={showPolicy} onClose={() => setShowPolicy(false)} />
    </SafeAreaView>
  );
}

// Modal de términos y privacidad, con la misma piel crema del login web.
function PolicyModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.modalShell} onPress={(e) => e.stopPropagation()}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Términos y privacidad</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Cerrar" hitSlop={10}>
              <Text style={styles.modalClose}>✕</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            <Text style={styles.modalSection}>Privacidad</Text>
            <PolicyCard title="Tus datos">
              Guardamos tus rutinas, hábitos y notas en tu cuenta para sincronizarlas entre
              dispositivos. No vendemos ni compartimos tu información con terceros.
            </PolicyCard>
            <PolicyCard title="Almacenamiento">
              Tu información se guarda en tu cuenta en el servidor. Recallyah necesita conexión a
              internet para funcionar.
            </PolicyCard>
            <Text style={styles.modalSection}>Términos de uso</Text>
            <PolicyCard title="Cuenta">
              Sos responsable de tu cuenta y del contenido que creás. Recallyah es una herramienta
              personal de organización, sin garantías.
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

// Estilos estáticos: la piel de auth es una sola (crema), no depende del esquema
// claro/oscuro del sistema (igual que auth.css de la web).
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: brand.crema },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  card: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },

  // Marca
  brand: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 20 },
  brandLogo: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: brand.dorado,
    alignItems: "center",
    justifyContent: "center",
  },
  brandLogoGlyph: { fontSize: 24 },
  brandName: { fontSize: 26, fontFamily: brandFonts.h800, letterSpacing: -0.5, color: brand.tinta },

  // Título
  title: { fontSize: 32, fontFamily: brandFonts.h800, letterSpacing: -0.8, lineHeight: 34, color: brand.tinta },
  subtitle: { marginTop: 8, fontSize: 15, fontFamily: brandFonts.body, color: brand.tintaSoft },

  // Switch login/registro
  switch: {
    flexDirection: "row",
    gap: 4,
    marginTop: 18,
    padding: 4,
    borderRadius: 12,
    backgroundColor: brand.tintaTrack,
  },
  switchBtn: {
    flex: 1,
    height: 42,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  switchBtnActive: {
    backgroundColor: brand.dorado,
    borderBottomWidth: 2,
    borderBottomColor: brand.doradoDeep,
  },
  switchTxt: { fontSize: 15, fontFamily: brandFonts.h700, color: brand.tintaSoft },
  switchTxtActive: { color: brand.tinta },

  // Términos
  terms: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginTop: 14 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: brand.tintaBorder,
    backgroundColor: brand.white,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxOn: { backgroundColor: brand.dorado, borderColor: brand.dorado },
  checkboxTick: { color: brand.tinta, fontSize: 13, fontWeight: "800", lineHeight: 15 },
  termsText: { flex: 1, fontSize: 13, lineHeight: 20, fontFamily: brandFonts.body, color: brand.tintaSoft },
  termsLink: { color: brand.coralDeep, fontFamily: brandFonts.body700, textDecorationLine: "underline" },

  // Form
  form: { marginTop: 14 },
  label: { fontSize: 14, fontFamily: brandFonts.h700, color: brand.tinta, marginTop: 10, marginBottom: 6 },
  input: {
    height: 48,
    borderWidth: 2,
    borderColor: brand.tintaBorder,
    borderRadius: 11,
    backgroundColor: brand.white,
    paddingHorizontal: 14,
    fontSize: 16,
    fontFamily: brandFonts.body,
    color: brand.tinta,
  },
  inputFocused: { borderColor: brand.azul },
  error: { marginTop: 10, fontSize: 13, fontFamily: brandFonts.body600, color: brand.coralDeep },

  // Submit (sticker: labio dorado-deep abajo)
  submit: {
    marginTop: 16,
    height: 50,
    borderRadius: 12,
    backgroundColor: brand.dorado,
    borderBottomWidth: 4,
    borderBottomColor: brand.doradoDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  submitPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
  submitDisabled: { opacity: 0.65 },
  submitTxt: { fontSize: 17, fontFamily: brandFonts.h800, color: brand.tinta },

  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(42,18,32,0.55)",
    justifyContent: "flex-end",
  },
  modalShell: {
    maxHeight: "82%",
    backgroundColor: brand.crema,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(42,18,32,0.1)",
  },
  modalTitle: { fontSize: 18, fontFamily: brandFonts.h800, color: brand.tinta },
  modalClose: { fontSize: 18, fontFamily: brandFonts.body, color: brand.tintaSoft },
  modalBody: { gap: 12, paddingBottom: 8 },
  modalSection: { fontSize: 15, fontFamily: brandFonts.h800, color: brand.tinta, marginTop: 4 },
  policyCard: {
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: "rgba(42,18,32,0.1)",
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  policyCardTitle: { fontSize: 15, fontFamily: brandFonts.h700, color: brand.tinta },
  policyCardText: { fontSize: 13, lineHeight: 20, fontFamily: brandFonts.body, color: brand.tintaSoft },
});
