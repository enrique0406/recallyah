import { useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, Share, StyleSheet, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { UserPlus } from "lucide-react-native";
import { ApiError } from "@recallyah/api-client";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { api } from "../../lib/api";
import { playFx, tic } from "../../lib/sound";
import { CHESTS_KEY, type ChestRef } from "../chests/api";
import { showChests } from "../chests/ChestScreen";
import { FRIENDS_KEY, avatarImg, fetchFriends, friendUrl } from "../friends/api";

// Desafío en DÚO (Oscar, 16 oct): debajo de los desafíos de Hábitos, un botón
// para invitar a un amigo. Al aceptar, los dos comparten un desafío de la semana
// y lo cumplen ENTRE LOS DOS (barra con lo de cada uno); cumplido, cada uno
// reclama un cofre morado.

interface Persona {
  id: string;
  name: string | null;
  avatar: string | null;
}
interface DuoState {
  duo: {
    id: string;
    status: "pending" | "active";
    yoInvite: boolean;
    compa: Persona;
    desafio: { id: string; meta: number; mio: number; suyo: number; progreso: number; completo: boolean; reclamado: boolean } | null;
  } | null;
  invitaciones: { id: string; from: Persona }[];
}

export const DUO_KEY = ["desafios", "duo"] as const;
const post = (path: string, body?: unknown) => api.request<DuoState>(`/desafios/duo${path}`, { method: "POST", body });

export function DuoDesafio({ dark }: { dark: boolean }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const qc = useQueryClient();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { data } = useQuery({ queryKey: DUO_KEY, queryFn: () => api.request<DuoState>("/desafios/duo"), refetchInterval: 60_000 });
  const [eligiendo, setEligiendo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: amigos } = useQuery({ queryKey: FRIENDS_KEY, queryFn: fetchFriends, enabled: eligiendo });

  const run = async (fn: () => Promise<DuoState>) => {
    setBusy(true);
    setError(null);
    try {
      qc.setQueryData(DUO_KEY, await fn());
    } catch (e) {
      // 409 = ya hay un dúo esta semana (de uno o del amigo; el mensaje dice cuál).
      const busy409 = e instanceof ApiError && e.status === 409;
      setError(busy409 ? (/amigo/i.test(e.message) ? tr("desafios.duo.errFriendBusy") : tr("desafios.duo.errBusy")) : tr("common.errorReintentar"));
      void qc.invalidateQueries({ queryKey: DUO_KEY });
    } finally {
      setBusy(false);
    }
  };

  const reclamar = async (id: string) => {
    setBusy(true);
    try {
      const r = await api.request<{ chest: ChestRef }>(`/desafios/duo/${id}/claim`, { method: "POST" });
      playFx("reto-gana");
      showChests([r.chest]);
      void qc.invalidateQueries({ queryKey: CHESTS_KEY });
    } catch {
      // ya reclamado o no cumplido: se refresca abajo
    } finally {
      void qc.invalidateQueries({ queryKey: DUO_KEY });
      setBusy(false);
    }
  };

  if (!data) return null;
  const sectionStyle = [styles.section, dark && { color: "rgba(255,255,255,0.85)" }];

  return (
    <View style={{ gap: 10 }}>
      <Text style={sectionStyle}>{tr("desafios.duo.titulo")}</Text>

      {/* Invitaciones recibidas */}
      {data.invitaciones.map((inv) => (
        <View key={inv.id} style={styles.card}>
          <View style={styles.rowCenter}>
            <Image source={avatarImg(inv.from.avatar)} style={styles.avatar} />
            <Text style={[styles.title, { flex: 1 }]}>{tr("desafios.duo.teInvita", { nombre: inv.from.name ?? "—" })}</Text>
          </View>
          <View style={styles.rowCenter}>
            <Pressable style={[styles.btn, { flex: 1 }]} disabled={busy} onPress={() => void run(() => post(`/${inv.id}/accept`))} accessibilityRole="button">
              <Text style={styles.btnTxt}>{tr("desafios.duo.aceptar")}</Text>
            </Pressable>
            <Pressable style={[styles.btnGhost, { flex: 1 }]} disabled={busy} onPress={() => void run(() => post(`/${inv.id}/reject`))} accessibilityRole="button">
              <Text style={styles.btnGhostTxt}>{tr("desafios.duo.rechazar")}</Text>
            </Pressable>
          </View>
        </View>
      ))}

      {data.duo?.status === "active" && data.duo.desafio ? (
        <DuoActivo duo={data.duo} busy={busy} onClaim={reclamar} styles={styles} />
      ) : data.duo?.status === "pending" ? (
        <View style={styles.card}>
          <View style={styles.rowCenter}>
            <Image source={avatarImg(data.duo.compa.avatar)} style={styles.avatar} />
            <Text style={[styles.desc, { flex: 1 }]}>{tr("desafios.duo.esperando", { nombre: data.duo.compa.name ?? "—" })}</Text>
          </View>
          <Pressable style={styles.btnGhost} disabled={busy} onPress={() => void run(() => post(`/${data.duo!.id}/cancel`))} accessibilityRole="button">
            <Text style={styles.btnGhostTxt}>{tr("desafios.duo.cancelar")}</Text>
          </Pressable>
        </View>
      ) : !eligiendo ? (
        <Pressable
          style={({ pressed }) => [styles.btn, styles.inviteBtn, pressed && { transform: [{ translateY: 2 }] }]}
          onPress={() => {
            tic();
            setEligiendo(true);
          }}
          accessibilityRole="button"
        >
          <UserPlus size={18} color="#2B1D2E" />
          <Text style={styles.btnTxt}>{tr("desafios.duo.invitar")}</Text>
        </Pressable>
      ) : (
        <View style={styles.card}>
          <Text style={styles.title}>{tr("desafios.duo.elegir")}</Text>
          {!amigos ? (
            <ActivityIndicator color={t.colors.accent} />
          ) : amigos.amigos.length === 0 ? (
            <>
              <Text style={styles.desc}>{tr("desafios.duo.sinAmigos")}</Text>
              <Pressable
                style={styles.btn}
                onPress={() => void Share.share({ message: tr("amigos.mensaje", { url: friendUrl(amigos.code) }) })}
                accessibilityRole="button"
              >
                <Text style={styles.btnTxt}>{tr("desafios.duo.compartir")}</Text>
              </Pressable>
            </>
          ) : (
            amigos.amigos.map((f) => (
              <Pressable
                key={f.id}
                style={({ pressed }) => [styles.friend, pressed && { opacity: 0.7 }]}
                disabled={busy}
                onPress={() => void run(() => post("/invite", { friendId: f.id })).then(() => setEligiendo(false))}
                accessibilityRole="button"
              >
                <Image source={avatarImg(f.avatar)} style={styles.avatar} />
                <Text style={[styles.title, { flex: 1 }]} numberOfLines={1}>
                  {f.name ?? "—"}
                </Text>
                <UserPlus size={18} color={t.colors.accentText} />
              </Pressable>
            ))
          )}
          <Pressable onPress={() => setEligiendo(false)} style={styles.btnGhost} accessibilityRole="button">
            <Text style={styles.btnGhostTxt}>{tr("inventario.cancelar")}</Text>
          </Pressable>
        </View>
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function DuoActivo({
  duo,
  busy,
  onClaim,
  styles,
}: {
  duo: NonNullable<DuoState["duo"]>;
  busy: boolean;
  onClaim: (id: string) => void;
  styles: Styles;
}) {
  const { t: tr } = useTranslation();
  const d = duo.desafio!;
  const mioPct = Math.min(1, d.mio / d.meta) * 100;
  const suyoPct = Math.min(100 - mioPct, (d.suyo / d.meta) * 100);
  return (
    <View style={[styles.card, d.completo && !d.reclamado && styles.cardDone]}>
      <View style={styles.rowCenter}>
        <Image source={avatarImg(duo.compa.avatar)} style={styles.avatar} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{tr(`desafios.${d.id}.t`)}</Text>
          <Text style={styles.desc}>{tr(`desafios.${d.id}.d`)}</Text>
        </View>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${mioPct}%`, backgroundColor: "#F2B705" }]} />
        <View style={[styles.fill, { width: `${suyoPct}%`, backgroundColor: "#7C5CFF" }]} />
      </View>
      <View style={styles.rowCenter}>
        <View style={[styles.dot, { backgroundColor: "#F2B705" }]} />
        <Text style={styles.legend}>
          {tr("desafios.duo.usted")} {d.mio}
        </Text>
        <View style={[styles.dot, { backgroundColor: "#7C5CFF" }]} />
        <Text style={[styles.legend, { flex: 1 }]} numberOfLines={1}>
          {duo.compa.name ?? "—"} {d.suyo}
        </Text>
        <Text style={styles.count}>
          {d.progreso}/{d.meta}
        </Text>
      </View>
      {d.completo && !d.reclamado ? (
        <Pressable style={styles.btn} disabled={busy} onPress={() => onClaim(duo.id)} accessibilityRole="button">
          <Text style={styles.btnTxt}>{tr("desafios.reclamar")}</Text>
        </Pressable>
      ) : d.reclamado ? (
        <Text style={styles.done}>{tr("desafios.reclamado")}</Text>
      ) : (
        <Text style={styles.legend}>{tr("desafios.duo.premio")}</Text>
      )}
    </View>
  );
}

type Styles = ReturnType<typeof makeStyles>;
const makeStyles = (t: Theme) =>
  StyleSheet.create({
    section: { fontFamily: brandFonts.h700, fontSize: 13, letterSpacing: 0.5, color: t.colors.textFaint, textTransform: "uppercase" },
    card: {
      gap: 10,
      backgroundColor: t.colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      padding: 12,
    },
    cardDone: { borderColor: "#F2B705", borderWidth: 2 },
    rowCenter: { flexDirection: "row", alignItems: "center", gap: 8 },
    avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: t.colors.surface2 },
    title: { fontFamily: brandFonts.h800, fontSize: 15, color: t.colors.text },
    desc: { fontFamily: brandFonts.body500, fontSize: 13, color: t.colors.textFaint },
    track: { flexDirection: "row", height: 10, borderRadius: 5, backgroundColor: t.colors.surface2, overflow: "hidden" },
    fill: { height: "100%" },
    dot: { width: 9, height: 9, borderRadius: 5 },
    legend: { fontFamily: brandFonts.body600, fontSize: 12, color: t.colors.textSoft },
    count: { fontFamily: brandFonts.h700, fontSize: 12, color: t.colors.textSoft },
    btn: {
      flexDirection: "row",
      gap: 8,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#F2B705",
      borderRadius: 999,
      paddingVertical: 11,
      paddingHorizontal: 14,
      borderBottomWidth: 3,
      borderBottomColor: "#C99400",
    },
    inviteBtn: { marginTop: 2 },
    btnTxt: { fontFamily: brandFonts.h800, fontSize: 14, color: "#2B1D2E", textAlign: "center", flexShrink: 1 },
    btnGhost: { alignItems: "center", justifyContent: "center", paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: t.colors.border },
    btnGhostTxt: { fontFamily: brandFonts.h700, fontSize: 14, color: t.colors.textSoft },
    friend: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
    done: { fontFamily: brandFonts.body600, fontSize: 12, color: "#2F8F5B", textAlign: "center" },
    error: { fontFamily: brandFonts.body600, fontSize: 13, color: "#C0392B", textAlign: "center" },
  });
