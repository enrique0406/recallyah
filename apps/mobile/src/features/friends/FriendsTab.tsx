import { useMemo } from "react";
import { EmptyGecko } from "../../components/EmptyGecko";
import { ActivityIndicator, Image, Pressable, Share, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChevronRight, Share2 } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { AVATARS, FRIENDS_KEY, avatarImg, fetchFriends, friendUrl, setAvatar, type Avatar } from "./api";

// Pestaña "Amigos" de la pantalla de la racha (spec 6.3 + decisiones de Oscar):
// arriba "Compartir enlace" (como Duolingo, sin buscar por nombre), la foto de
// perfil (uno de los 4 personajes, gratis) y la lista: foto + nombre; al tocar
// uno se abre su perfil.
export function FriendsTab() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { data, isLoading } = useQuery({ queryKey: FRIENDS_KEY, queryFn: fetchFriends });

  const compartir = () => {
    if (!data) return;
    void Share.share({ message: tr("amigos.mensaje", { url: friendUrl(data.code) }) });
  };

  const elegir = (a: Avatar) => {
    qc.setQueryData(FRIENDS_KEY, data ? { ...data, avatar: a } : data);
    // La foto también se ve en Ajustes (MySummary): refrescarla al guardar.
    void setAvatar(a)
      .then(() => qc.invalidateQueries({ queryKey: ["friends", "me"] }))
      .catch(() => qc.invalidateQueries({ queryKey: FRIENDS_KEY }));
  };

  if (isLoading || !data) return <ActivityIndicator color={t.colors.accent} style={{ marginVertical: 24 }} />;

  return (
    <View style={styles.wrap}>
      <Pressable onPress={compartir} style={({ pressed }) => [styles.share, pressed && { transform: [{ translateY: 2 }] }]} accessibilityRole="button">
        <Share2 size={20} color="#2B1D2E" />
        <Text style={styles.shareTxt}>{tr("amigos.compartir")}</Text>
      </Pressable>
      <Text style={styles.hint}>{tr("amigos.compartirSub")}</Text>

      <Text style={styles.section}>{tr("amigos.suFoto")}</Text>
      <View style={styles.avatars}>
        {AVATARS.map((a) => {
          const on = (data.avatar ?? "memo") === a;
          return (
            <Pressable key={a} onPress={() => elegir(a)} style={[styles.avatarBtn, on && styles.avatarOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
              <Image source={avatarImg(a)} style={styles.avatarImg} />
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.section}>{tr("amigos.tusAmigos")}</Text>
      {data.amigos.length === 0 ? (
        <EmptyGecko size={88}>{tr("amigos.vacio")}</EmptyGecko>
      ) : (
        data.amigos.map((f) => (
          <Pressable
            key={f.id}
            onPress={() => router.push(`/perfil/${f.id}` as unknown as Href)}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
          >
            <Image source={avatarImg(f.avatar)} style={styles.rowImg} />
            <Text style={styles.rowName} numberOfLines={1}>
              {f.name ?? "—"}
            </Text>
            <ChevronRight size={20} color={t.colors.textFaint} />
          </Pressable>
        ))
      )}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: 12, paddingTop: 12 },
    share: {
      flexDirection: "row",
      gap: 8,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#F2B705",
      borderRadius: 999,
      paddingVertical: 10,
      borderBottomWidth: 3,
      borderBottomColor: "#C99400",
    },
    shareTxt: { fontFamily: brandFonts.h800, fontSize: 15, color: "#2B1D2E" },
    hint: { fontFamily: brandFonts.body500, fontSize: 13, color: t.colors.textFaint, textAlign: "center" },
    section: { fontFamily: brandFonts.h700, fontSize: 12, letterSpacing: 0.5, color: t.colors.textFaint, textTransform: "uppercase", marginTop: 8 },
    avatars: { flexDirection: "row", justifyContent: "flex-start", gap: 12 },
    avatarBtn: { width: 56, aspectRatio: 1, borderRadius: 999, borderWidth: 3, borderColor: "transparent", overflow: "hidden", backgroundColor: t.colors.surface2 },
    avatarOn: { borderColor: t.colors.accent },
    avatarImg: { width: "100%", height: "100%" },
    empty: { fontFamily: brandFonts.body500, fontSize: 14, color: t.colors.textFaint, textAlign: "center", paddingVertical: 12 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: t.colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: t.colors.border,
      paddingVertical: 6,
      paddingHorizontal: 10,
    },
    rowImg: { width: 34, height: 34, borderRadius: 17, backgroundColor: t.colors.surface2 },
    rowName: { flex: 1, fontFamily: brandFonts.h700, fontSize: 15, color: t.colors.text },
  });
