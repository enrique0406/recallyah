import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { StatusBar } from "expo-status-bar";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { Check, Eye, EyeOff } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ApiError } from "@recallyah/api-client";
import { useAuth } from "./AuthContext";
import { api } from "../lib/api";
import { brand } from "../theme/theme";
import { SocialLogin } from "./SocialLogin";
import { brandFonts, useBrandFonts } from "../theme/fonts";
import i18n from "../i18n/config";

type Mode = "login" | "register";

// Espejo del manejo de errores de la web: mensaje del backend (ApiError) o de
// validación local (ZodError por forma); cualquier otra cosa (fetch que revienta
// sin red, TypeError nativo, etc.) es "sin conexión" — nunca se muestra el texto
// crudo del error (viene en inglés y sin traducir en RN/iOS).
// Plano (no-hook): se llama desde dentro de un catch, por eso usa i18n.t directo.
function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err && typeof err === "object" && (err as { name?: string }).name === "ZodError") {
    const issues = (err as { issues?: { message?: string }[] }).issues;
    return issues?.[0]?.message ?? i18n.t("auth.errores.datosInvalidos");
  }
  return i18n.t("auth.errores.sinConexion");
}

// Pantalla de autenticación con la PIEL "sticker" del login web (coral/crema/
// dorado, DESIGN-TOKENS §10). Replica la variante MOBILE del web: fondo crema a
// pantalla completa (sin el split coral+video del desktop). Email + contraseña
// contra el backend; términos solo al registrarse.
export function AuthScreen({ initialMode }: { initialMode: Mode }) {
  const [fontsLoaded, fontError] = useBrandFonts();
  const { t: tr } = useTranslation();
  const { setUser } = useAuth();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);
  const [screen, setScreen] = useState<"auth" | "forgot">("auth");

  // Teclado: KeyboardAwareScrollView (react-native-keyboard-controller) mantiene
  // el input enfocado visible sobre el teclado en iOS y Android de forma nativa
  // (usa el KeyboardProvider del layout raíz). onFieldFocus solo marca el campo
  // enfocado para el borde azul.
  const onFieldFocus = (field: string) => () => setFocused(field);

  const isSignup = mode === "register";

  const switchMode = (next: Mode) => {
    setMode(next);
    setError("");
  };

  async function submit() {
    setError("");
    if (isSignup && !acceptedTerms) {
      setError(tr("auth.errores.aceptarTerminos"));
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError(tr("auth.errores.completarCampos"));
      return;
    }
    if (isSignup && password.length < 8) {
      setError(tr("auth.errores.contrasenaCorta"));
      return;
    }

    setLoading(true);
    try {
      let user;
      if (isSignup) {
        const name =
          [firstName, lastName].map((s) => s.trim()).filter(Boolean).join(" ") || undefined;
        user = await api.register({ email: cleanEmail, password, name });
      } else {
        user = await api.login({ email: cleanEmail, password });
      }
      // Un instante de "listo" (botón → check) antes de pasarle el usuario a
      // AuthProvider: así la entrada a la app no es un corte seco, se siente
      // como una transición (el fade_from_bottom del Stack hace el resto).
      setLoading(false);
      setSuccess(true);
      setTimeout(() => setUser(user), 420);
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

  if (screen === "forgot") {
    return <ForgotPasswordView presetEmail={email} onBack={() => setScreen("auth")} />;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <KeyboardAwareScrollView
        style={styles.flex}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bottomOffset={24}
      >
        <View style={styles.card}>
          {/* Marca */}
          <Animated.View entering={FadeInDown.duration(380)} style={styles.brand}>
            <Image
              source={require("../../assets/logo.png")}
              style={styles.brandLogo}
              resizeMode="contain"
              accessibilityLabel="Recallyah"
            />
            <Text style={styles.brandName}>Recallyah</Text>
          </Animated.View>

          {/* Título + subtítulo */}
          <Animated.View entering={FadeInDown.delay(70).duration(380)}>
            <Text style={styles.title}>
              {isSignup ? tr("auth.crearCuenta") : tr("auth.entrarCuenta")}
            </Text>
            <Text style={styles.subtitle}>{tr("auth.subtitulo")}</Text>
          </Animated.View>

          {/* Switch login / registro */}
          <Animated.View entering={FadeInDown.delay(130).duration(380)} style={styles.switch} accessibilityRole="tablist">
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: !isSignup }}
              style={[styles.switchBtn, !isSignup && styles.switchBtnActive]}
              onPress={() => switchMode("login")}
            >
              <Text style={[styles.switchTxt, !isSignup && styles.switchTxtActive]}>
                {tr("auth.iniciarSesion")}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: isSignup }}
              style={[styles.switchBtn, isSignup && styles.switchBtnActive]}
              onPress={() => switchMode("register")}
            >
              <Text style={[styles.switchTxt, isSignup && styles.switchTxtActive]}>
                {tr("auth.crearCuentaCorta")}
              </Text>
            </Pressable>
          </Animated.View>

          {/* Términos: solo al registrarse */}
          {isSignup && (
            <Animated.View entering={FadeInDown.duration(260)}>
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
                {tr("auth.acepto")}{" "}
                <Text style={styles.termsLink} onPress={() => setShowPolicy(true)}>
                  {tr("auth.terminos")}
                </Text>{" "}
                {tr("auth.yLa")}{" "}
                <Text style={styles.termsLink} onPress={() => setShowPolicy(true)}>
                  {tr("auth.politicaPrivacidad")}
                </Text>
                .
              </Text>
            </Pressable>
            </Animated.View>
          )}

          {/* Apple / Google arriba del formulario (Oscar, 27 oct). Mismo correo =
              misma cuenta (lo resuelve el backend). */}
          <Animated.View entering={FadeInDown.delay(180).duration(380)}>
            <SocialLogin onDone={setUser} onError={setError} />
          </Animated.View>

          {/* Campos */}
          <Animated.View entering={FadeInDown.delay(220).duration(420)} style={styles.form}>
            {isSignup && (
              <>
                <Text style={styles.label}>{tr("auth.nombre")}</Text>
                <TextInput
                  style={inputStyle("firstName")}
                  placeholder={tr("auth.nombrePlaceholder")}
                  placeholderTextColor={brand.tintaFaint}
                  autoCapitalize="words"
                  autoComplete="name-given"
                  textContentType="givenName"
                  value={firstName}
                  onChangeText={setFirstName}
                  onFocus={onFieldFocus("firstName")}
                  onBlur={() => setFocused(null)}
                />
                <Text style={styles.label}>{tr("auth.apellido")}</Text>
                <TextInput
                  style={inputStyle("lastName")}
                  placeholder={tr("auth.apellidoPlaceholder")}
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

            <Text style={styles.label}>{tr("auth.correo")}</Text>
            <TextInput
              style={inputStyle("email")}
              placeholder={tr("auth.correoPlaceholder")}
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

            <Text style={styles.label}>{tr("auth.contrasena")}</Text>
            {/* La caja pasa al contenedor y el input queda "pelado" adentro: es lo
                que deja meter el ojo dentro del borde, en vez de al lado. */}
            <View style={[styles.passwordWrap, focused === "password" && styles.inputFocused]}>
              <TextInput
                style={styles.passwordInput}
                secureTextEntry={!showPassword}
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
              <Pressable
                onPress={() => setShowPassword((s) => !s)}
                hitSlop={10}
                style={styles.eyeBtn}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? tr("auth.ocultarContrasena") : tr("auth.mostrarContrasena")}
              >
                {showPassword ? (
                  <EyeOff size={20} color={brand.tintaFaint} />
                ) : (
                  <Eye size={20} color={brand.tintaFaint} />
                )}
              </Pressable>
            </View>

            {!isSignup && (
              <Pressable
                onPress={() => {
                  setError("");
                  setScreen("forgot");
                }}
                hitSlop={8}
                style={styles.forgotLink}
                accessibilityRole="button"
              >
                <Text style={styles.forgotLinkText}>{tr("auth.olvidasteContrasena")}</Text>
              </Pressable>
            )}

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: loading || success, busy: loading }}
              disabled={loading || success}
              onPress={submit}
              style={({ pressed }) => [
                styles.submit,
                pressed && !loading && !success && styles.submitPressed,
                (loading || success) && styles.submitDisabled,
              ]}
            >
              {success ? (
                <Animated.View entering={ZoomIn.springify().damping(9).mass(0.7)}>
                  <Check size={22} color={brand.tinta} strokeWidth={3} />
                </Animated.View>
              ) : loading ? (
                <ActivityIndicator color={brand.tinta} />
              ) : (
                <Text style={styles.submitTxt}>
                  {isSignup ? tr("auth.crearCuentaCorta") : tr("auth.entrar")}
                </Text>
              )}
            </Pressable>
          </Animated.View>
        </View>
      </KeyboardAwareScrollView>

      <PolicyModal visible={showPolicy} onClose={() => setShowPolicy(false)} />
    </SafeAreaView>
  );
}

// Recuperar contraseña: pide el correo y dispara el enlace de reset. El cambio
// de contraseña se completa en el enlace del correo (web, HTTPS) — no en la app:
// meter el token de reset en un deep link `recallyah://` lo dejaría expuesto a que
// otra app registre el mismo esquema y lo intercepte.
function ForgotPasswordView({
  presetEmail,
  onBack,
}: {
  presetEmail: string;
  onBack: () => void;
}) {
  const [email, setEmail] = useState(presetEmail);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [focused, setFocused] = useState(false);
  const { t: tr } = useTranslation();

  async function submit() {
    setError("");
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError(tr("auth.errores.escribirCorreo"));
      return;
    }
    setLoading(true);
    try {
      // El backend responde igual exista o no la cuenta (anti-enumeración), así
      // que el mensaje de éxito es siempre el mismo, sin revelar nada.
      await api.requestPasswordReset(cleanEmail);
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <KeyboardAwareScrollView
        style={styles.flex}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bottomOffset={24}
      >
        <View style={styles.card}>
          <View style={styles.brand}>
            <Image
              source={require("../../assets/logo.png")}
              style={styles.brandLogo}
              resizeMode="contain"
              accessibilityLabel="Recallyah"
            />
            <Text style={styles.brandName}>Recallyah</Text>
          </View>

          {sent ? (
            <>
              <Text style={styles.title}>{tr("auth.recuperar.revisarCorreo")}</Text>
              <Text style={styles.subtitle}>{tr("auth.recuperar.enviadoMensaje")}</Text>
              <Pressable
                onPress={onBack}
                style={({ pressed }) => [
                  styles.submit,
                  { marginTop: 24 },
                  pressed && styles.submitPressed,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.submitTxt}>{tr("auth.recuperar.volverAIniciar")}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.title}>{tr("auth.recuperar.titulo")}</Text>
              <Text style={styles.subtitle}>{tr("auth.recuperar.subtitulo")}</Text>

              <View style={styles.form}>
                <Text style={styles.label}>{tr("auth.correo")}</Text>
                <TextInput
                  style={[styles.input, focused && styles.inputFocused]}
                  placeholder={tr("auth.correoPlaceholder")}
                  placeholderTextColor={brand.tintaFaint}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  onSubmitEditing={submit}
                  returnKeyType="send"
                  autoFocus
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
                    <Text style={styles.submitTxt}>{tr("auth.recuperar.enviarEnlace")}</Text>
                  )}
                </Pressable>

                <Pressable onPress={onBack} hitSlop={8} style={styles.backLink}>
                  <Text style={styles.backLinkText}>{tr("auth.recuperar.volverAIniciar")}</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

// Modal de términos y privacidad, con la misma piel crema del login web.
function PolicyModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t: tr } = useTranslation();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.modalShell} onPress={(e) => e.stopPropagation()}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{tr("auth.politica.titulo")}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={tr("common.cerrar")} hitSlop={10}>
              <Text style={styles.modalClose}>✕</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            <Text style={styles.modalSection}>{tr("auth.politica.privacidad")}</Text>
            <PolicyCard title={tr("auth.politica.datosTitulo")}>
              {tr("auth.politica.datosTexto")}
            </PolicyCard>
            <PolicyCard title={tr("auth.politica.almacenamientoTitulo")}>
              {tr("auth.politica.almacenamientoTexto")}
            </PolicyCard>
            <Text style={styles.modalSection}>{tr("auth.politica.terminosDeUso")}</Text>
            <PolicyCard title={tr("auth.politica.cuentaTitulo")}>
              {tr("auth.politica.cuentaTexto")}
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

  // Marca (logo real de Recallyah, transparente sobre la crema)
  brand: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 20 },
  brandLogo: { width: 48, height: 48 },
  brandName: { fontSize: 26, fontFamily: brandFonts.h800, letterSpacing: -0.5, color: brand.tinta, paddingRight: 14, paddingLeft: 2 },

  // Título
  title: { fontSize: 32, fontFamily: brandFonts.h800, letterSpacing: -0.8, lineHeight: 34, color: brand.tinta },
  subtitle: { marginTop: 8, fontSize: 15, fontFamily: brandFonts.body, color: brand.tintaSoft },

  // Switch login/registro
  switch: {
    flexDirection: "row",
    marginTop: 18,
    borderBottomWidth: 3,
    borderBottomColor: brand.tintaTrack,
  },
  switchBtn: {
    flex: 1,
    height: 42,
    marginBottom: -3,
    borderBottomWidth: 4,
    borderBottomColor: "transparent",
    borderRadius: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  switchBtnActive: { borderBottomColor: brand.dorado },
  switchTxt: { fontSize: 14, fontFamily: brandFonts.h800, letterSpacing: 1, textTransform: "uppercase", color: brand.tintaSoft },
  switchTxtActive: { color: brand.doradoDeep },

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
  checkboxTick: { color: brand.tinta, fontSize: 13, fontFamily: brandFonts.h800, lineHeight: 15 },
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

  // Contraseña: misma caja que `input` (mismo alto/borde/relleno, así no
  // desentona con Correo), pero en fila, para que el ojo viva DENTRO del borde.
  passwordWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    borderWidth: 2,
    borderColor: brand.tintaBorder,
    borderRadius: 11,
    backgroundColor: brand.white,
    paddingHorizontal: 14,
  },
  passwordInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: brandFonts.body,
    color: brand.tinta,
    // Sin esto Android le mete padding vertical propio y el texto queda alto
    // dentro de la caja de 48 (el input suelto no lo sufría: ocupaba toda la caja).
    paddingVertical: 0,
  },
  eyeBtn: { paddingLeft: 10 },
  error: { marginTop: 10, fontSize: 13, fontFamily: brandFonts.body600, color: brand.coralDeep },

  // Enlaces (recuperar contraseña / volver)
  forgotLink: { alignSelf: "flex-end", marginTop: 12 },
  forgotLinkText: { fontSize: 13, fontFamily: brandFonts.body700, color: brand.coralDeep },
  backLink: { alignSelf: "center", marginTop: 18, paddingVertical: 4 },
  backLinkText: { fontSize: 14, fontFamily: brandFonts.body700, color: brand.coralDeep },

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
