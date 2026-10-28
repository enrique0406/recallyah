import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { AuthUser } from "@recallyah/schemas";
import { api } from "../lib/api";
import { brand } from "../theme/theme";
import { brandFonts } from "../theme/fonts";
import { AppleLogo, GoogleLogo } from "./SocialIcons";

// "Continuar con Apple / Google" (Oscar, 16 oct). MISMO CORREO = MISMA CUENTA:
// el backend liga por correo verificado, así que si alguien creó la cuenta con
// contraseña y después entra con Google o Apple usando ese correo, entra a la
// misma cuenta (ver AuthService.linkByEmail).
//
// Los módulos nativos se cargan con require dentro de try: un dev client viejo
// (compilado antes de instalarlos) no los tiene y la pantalla tiene que seguir
// funcionando — simplemente no muestra el botón.

/* eslint-disable @typescript-eslint/no-require-imports */
type AppleMod = typeof import("expo-apple-authentication");
type GoogleMod = typeof import("@react-native-google-signin/google-signin");
let Apple: AppleMod | null = null;
let Google: GoogleMod | null = null;
try {
  if (Platform.OS === "ios") Apple = require("expo-apple-authentication") as AppleMod;
} catch {
  Apple = null;
}
try {
  Google = require("@react-native-google-signin/google-signin") as GoogleMod;
} catch {
  Google = null;
}
/* eslint-enable @typescript-eslint/no-require-imports */

// Client IDs de Google (consola de Google Cloud). El WEB es el que firma el
// idToken que verifica el backend (GOOGLE_CLIENT_ID); el de iOS lo exige el SDK
// en iPhone. Sin el web client ID, el botón de Google no aparece.
const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "";
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "";

let googleConfigured = false;
function configureGoogle(): boolean {
  if (!Google || !GOOGLE_WEB_CLIENT_ID) return false;
  if (!googleConfigured) {
    Google.GoogleSignin.configure({
      webClientId: GOOGLE_WEB_CLIENT_ID,
      iosClientId: GOOGLE_IOS_CLIENT_ID || undefined,
    });
    googleConfigured = true;
  }
  return true;
}

export function SocialLogin({ onDone, onError }: { onDone: (u: AuthUser) => void; onError: (msg: string) => void }) {
  const { t: tr } = useTranslation();
  const [busy, setBusy] = useState<"apple" | "google" | null>(null);
  const showApple = !!Apple && Platform.OS === "ios";
  const showGoogle = !!Google && !!GOOGLE_WEB_CLIENT_ID;
  if (!showApple && !showGoogle) return null;

  const conApple = async () => {
    if (!Apple) return;
    setBusy("apple");
    try {
      const cred = await Apple.signInAsync({
        requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL],
      });
      if (!cred.identityToken) throw new Error("no-token");
      const name = [cred.fullName?.givenName, cred.fullName?.familyName].filter(Boolean).join(" ") || undefined;
      onDone(await api.loginWithApple(cred.identityToken, name));
    } catch (e) {
      // Cancelar no es un error.
      if ((e as { code?: string })?.code !== "ERR_REQUEST_CANCELED") onError(tr("auth.social.error"));
    } finally {
      setBusy(null);
    }
  };

  const conGoogle = async () => {
    if (!Google || !configureGoogle()) return;
    setBusy("google");
    try {
      await Google.GoogleSignin.hasPlayServices();
      const res = await Google.GoogleSignin.signIn();
      if (res.type !== "success") return; // canceló
      const idToken = res.data.idToken;
      if (!idToken) throw new Error("no-token");
      onDone(await api.loginWithGoogle(idToken));
    } catch {
      onError(tr("auth.social.error"));
    } finally {
      setBusy(null);
    }
  };

  // Apple/Google van PRIMERO (Oscar, 27 oct: "debe estar por arriba de usuario
  // y contraseña") y el separador "o" queda abajo, de cara al formulario que
  // sigue debajo.
  return (
    <View style={styles.wrap}>
      {showApple ? (
        <Pressable onPress={() => void conApple()} disabled={!!busy} style={[styles.btn, styles.apple]} accessibilityRole="button">
          {busy === "apple" ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <AppleLogo size={20} />
              <Text style={[styles.txt, { color: "#fff" }]}>{tr("auth.social.apple")}</Text>
            </>
          )}
        </Pressable>
      ) : null}
      {showGoogle ? (
        <Pressable onPress={() => void conGoogle()} disabled={!!busy} style={[styles.btn, styles.google]} accessibilityRole="button">
          {busy === "google" ? (
            <ActivityIndicator color={brand.tinta} />
          ) : (
            <>
              <GoogleLogo size={20} />
              <Text style={styles.txt}>{tr("auth.social.google")}</Text>
            </>
          )}
        </Pressable>
      ) : null}
      <View style={styles.sep}>
        <View style={styles.line} />
        <Text style={styles.sepTxt}>{tr("auth.social.o")}</Text>
        <View style={styles.line} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, marginTop: 14 },
  sep: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 2 },
  line: { flex: 1, height: 1, backgroundColor: brand.tintaTrack },
  sepTxt: { fontFamily: brandFonts.body600, fontSize: 13, color: brand.tintaSoft },
  btn: { height: 48, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  apple: { backgroundColor: "#000" },
  google: { backgroundColor: "#fff", borderWidth: 1, borderColor: brand.tintaTrack },
  txt: { fontFamily: brandFonts.h700, fontSize: 15, color: brand.tinta },
});
