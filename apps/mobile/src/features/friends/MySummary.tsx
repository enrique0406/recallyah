import { useMemo } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { GeckoType } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { geckoName } from "../../domain/pet";
import { api } from "../../lib/api";
import { avatarImg } from "./api";

// Su propia foto y resumen en Ajustes (Oscar, 16 oct): igual que el perfil de un
// amigo, pero de uno mismo — racha, XP, liga, personajes y amigos. Tocar la foto
// o "Ver mi racha" abre la pantalla de la racha (ahí se cambia la foto).

export interface MySummaryData {
  id: string;
  name: string | null;
  avatar: string | null;
  unido: string;
  racha: number;
  xp: number;
  liga: string | null;
  geckos: { tipo: string; fase: number }[];
  amigos: number;
}

export const MY_SUMMARY_KEY = ["friends", "me"] as const;
export const fetchMySummary = () => api.request<MySummaryData>("/friends/me");

/** Foto de perfil propia (el personaje elegido). */
export function MyAvatar({ size }: { size: number }) {
  const t = useTheme();
  const router = useRouter();
  const { data } = useQuery({ queryKey: MY_SUMMARY_KEY, queryFn: fetchMySummary });
  return (
    <Pressable onPress={() => router.push("/racha" as unknown as Href)} accessibilityRole="button">
      <Image source={avatarImg(data?.avatar)} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.colors.surface2 }} />
    </Pressable>
  );
}

export function MySummary() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const router = useRouter();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { data } = useQuery({ queryKey: MY_SUMMARY_KEY, queryFn: fetchMySummary });
  if (!data) return null;
  // Oscar (16 oct): sin la caja grande; 4 cuadros en 2×2 — racha + XP / liga + personaje.
  const g = data.geckos[data.geckos.length - 1];
  const ir = () => router.push("/racha" as unknown as Href);
  return (
    <View style={styles.grid}>
      <View style={styles.row}>
        <Stat n={String(data.racha)} label={tr("amigos.racha")} styles={styles} onPress={ir} />
        <Stat n={String(data.xp)} label={tr("amigos.xp")} styles={styles} onPress={ir} />
      </View>
      <View style={styles.row}>
        <Stat n={data.liga ?? tr("amigos.sinLiga")} label={tr("amigos.liga")} styles={styles} onPress={() => router.push("/ligas" as unknown as Href)} />
        <Pressable style={styles.stat} onPress={() => router.push("/habitos" as unknown as Href)} accessibilityRole="button">
          {/* Oscar (16 oct): solo el nombre del gecko y su fase, sin imagen. */}
          <Text style={styles.statN} numberOfLines={1} adjustsFontSizeToFit>
            {g ? geckoName(g.tipo as GeckoType) : "—"}
          </Text>
          <Text style={styles.statLbl} numberOfLines={1}>
            {g ? tr("amigos.fase", { n: g.fase }) : tr("amigos.personajes")}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function Stat({ n, label, styles, onPress }: { n: string; label: string; styles: Styles; onPress?: () => void }) {
  return (
    <Pressable style={styles.stat} onPress={onPress} accessibilityRole="button">
      <Text style={styles.statN} numberOfLines={1} adjustsFontSizeToFit>
        {n}
      </Text>
      <Text style={styles.statLbl} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

type Styles = ReturnType<typeof makeStyles>;
const makeStyles = (t: Theme) =>
  StyleSheet.create({
    grid: { gap: 8, marginVertical: 8 },
    row: { flexDirection: "row", gap: 8 },
    stat: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
      minHeight: 54,
      backgroundColor: t.colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      padding: 10,
    },
    statN: { fontFamily: brandFonts.h800, fontSize: 18, color: t.colors.text },
    statLbl: { fontFamily: brandFonts.body600, fontSize: 12, color: t.colors.textFaint },
    geckos: { flexDirection: "row", gap: 8, justifyContent: "center" },
    gecko: { alignItems: "center", width: "30%" },
    geckoImg: { width: 44, height: 44 },
    geckoTxt: { fontFamily: brandFonts.body600, fontSize: 11, color: t.colors.text },
    link: { alignSelf: "center", paddingVertical: 4 },
    linkTxt: { fontFamily: brandFonts.h700, fontSize: 13, color: t.colors.accentText },
  });
