import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ApiError } from "@recallyah/api-client";
import { api } from "../../src/lib/api";
import { useAuth } from "../../src/auth/AuthContext";
import { setPendingGym } from "../../src/features/gym/pendingGym";
import { SNAPSHOT_KEY } from "../../src/features/habits/api";
import { CardModal, ModalButton, ModalText, ModalTitle } from "../../src/shell/CardModal";
import { playFx, vibrar } from "../../src/lib/sound";
import { brandFonts } from "../../src/theme/fonts";
import { useTheme } from "../../src/theme/useTheme";

// QR del gimnasio, lado de la app (spec 1.4 + modales 8, 9 y 10 de la Parte 7).
// recallyah://gym/<token> (el QR del panel lleva a recallyah.com/gym/<token>).
// Sin sesión: guarda el token y manda a iniciar sesión; al entrar vuelve acá.
// Con sesión (Oscar, 15 oct): se salta el cuestionario normal y se pregunta
// (1) el objetivo y (2) si quiere la rutina del gym → canje. Si su correo está
// en la lista del gym recibe el Pro ya; si no, queda una solicitud para el
// gimnasio (el resultado le llega al entrar, ver GymStatusSync).

const OBJETIVOS = ["bajar", "musculo", "condicion", "fuerza", "salud", "constancia"] as const;

type Resultado =
  | { tipo: "ok"; vence: string }
  | { tipo: "pendiente"; gym: string }
  | { tipo: "rechazado"; gym: string }
  | { tipo: "canjeado" }
  | { tipo: "invalido" };

export default function GymScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { user, status, setUser } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const t = useTheme();
  const { t: tr, i18n } = useTranslation();
  const [busy, setBusy] = useState<"rutinas" | "mias" | null>(null);
  const [objetivo, setObjetivo] = useState<string | null>(null);
  const [res, setRes] = useState<Resultado | null>(null);

  // Sin sesión: recordar el QR e ir a entrar/crear cuenta.
  useEffect(() => {
    if (status === "guest" && token) {
      setPendingGym(token);
      router.replace("/login" as unknown as Href);
    }
  }, [status, token, router]);

  const { data, isError } = useQuery({
    queryKey: ["gym-join", token],
    queryFn: () => api.request<{ gym: { name: string }; canjeado: boolean }>(`/gym-join/${token}`),
    enabled: status === "authed" && !!token,
    retry: false,
  });

  useEffect(() => {
    if (data?.canjeado) setRes({ tipo: "canjeado" });
    if (isError) setRes({ tipo: "invalido" });
  }, [data, isError]);

  async function canjear(rutinas: boolean) {
    setBusy(rutinas ? "rutinas" : "mias");
    try {
      const r = await api.request<{ estado: "aprobado" | "pendiente" | "rechazado"; gym: string; vence?: string }>("/gym-join", {
        method: "POST",
        body: { token, rutinas, objetivo: objetivo ?? undefined },
      });
      // Sin cuestionario normal: el servidor ya le puso su perfil; refrescar.
      const me = await api.me().catch(() => null);
      if (me) setUser(me);
      void qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });
      if (r.estado === "aprobado" && r.vence) {
        vibrar("personaje");
        setRes({ tipo: "ok", vence: r.vence });
      } else {
        playFx("modal-abre");
        setRes(r.estado === "rechazado" ? { tipo: "rechazado", gym: r.gym } : { tipo: "pendiente", gym: r.gym });
      }
    } catch (e) {
      const st = e instanceof ApiError ? e.status : 0;
      setRes(st === 409 ? { tipo: "canjeado" } : { tipo: "invalido" });
      playFx("aviso");
    } finally {
      setBusy(null);
    }
  }

  const salir = () => {
    setPendingGym(null);
    playFx("modal-cierra");
    router.replace("/" as unknown as Href);
  };

  const fecha = (day: string) =>
    new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${day}T12:00:00`));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.bg }]}>
      {!user || (!data && !res) ? (
        <ActivityIndicator style={{ flex: 1 }} color={t.colors.accent} />
      ) : (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <Text style={[styles.title, { color: t.colors.text }]}>
            {tr("modales.gymRegala", { gym: data?.gym.name ?? "" })}
          </Text>
          {!objetivo ? (
            <>
              <Text style={[styles.q, { color: t.colors.text }]}>{tr("modales.gymObjetivoTitulo")}</Text>
              <Text style={[styles.sub, { color: t.colors.textFaint }]}>{tr("modales.gymObjetivoSub")}</Text>
              {OBJETIVOS.map((o) => (
                <Opcion key={o} label={tr(`modales.obj_${o}`)} busy={false} disabled={false} onPress={() => setObjetivo(o)} />
              ))}
            </>
          ) : (
            <>
              <Text style={[styles.q, { color: t.colors.text }]}>{tr("modales.gymRutinaTitulo")}</Text>
              <Text style={[styles.sub, { color: t.colors.textFaint }]}>{tr("modales.gymRutinaSub")}</Text>
              <Opcion label={tr("modales.gymRutinaSi")} primary busy={busy === "rutinas"} disabled={!!busy} onPress={() => void canjear(true)} />
              <Opcion label={tr("modales.gymRutinaNo")} busy={busy === "mias"} disabled={!!busy} onPress={() => void canjear(false)} />
            </>
          )}
        </ScrollView>
      )}

      {res ? (
        <CardModal>
          {res.tipo === "ok" ? (
            <>
              <ModalTitle>{tr("modales.gymProTitulo")}</ModalTitle>
              <ModalText>{tr("modales.gymProMsg", { fecha: fecha(res.vence) })}</ModalText>
              <ModalButton label={tr("modales.empezar")} onPress={salir} />
            </>
          ) : res.tipo === "pendiente" ? (
            <>
              <ModalTitle>{tr("modales.gymPendienteTitulo")}</ModalTitle>
              <ModalText>{tr("modales.gymPendienteMsg", { gym: res.gym })}</ModalText>
              <ModalButton label={tr("racha.listo")} onPress={salir} />
            </>
          ) : res.tipo === "rechazado" ? (
            <>
              <ModalTitle>{tr("modales.gymNoSocioTitulo")}</ModalTitle>
              <ModalText>{tr("modales.gymRechazadoMsg", { gym: res.gym })}</ModalText>
              <ModalButton label={tr("racha.listo")} onPress={salir} />
            </>
          ) : res.tipo === "canjeado" ? (
            <>
              <ModalTitle>{tr("modales.gymCanjeadoTitulo")}</ModalTitle>
              <ModalText>{tr("modales.gymCanjeadoMsg")}</ModalText>
              <ModalButton label={tr("racha.listo")} onPress={salir} />
            </>
          ) : (
            <>
              <ModalTitle>{tr("common.ups")}</ModalTitle>
              <ModalText>{tr("modales.gymInvalido")}</ModalText>
              <ModalButton label={tr("racha.listo")} onPress={salir} />
            </>
          )}
        </CardModal>
      ) : null}
    </SafeAreaView>
  );
}

function Opcion({
  label,
  primary,
  busy,
  disabled,
  onPress,
}: {
  label: string;
  primary?: boolean;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.opt,
        primary
          ? { backgroundColor: "#F2B705", borderBottomColor: "#C99400" }
          : { backgroundColor: t.colors.surface, borderColor: t.colors.border, borderWidth: 2, borderBottomColor: t.colors.cardLip },
        pressed && { transform: [{ translateY: 2 }] },
      ]}
      accessibilityRole="button"
    >
      {busy ? (
        <ActivityIndicator color="#2B1D2E" />
      ) : (
        <Text style={[styles.optTxt, { color: primary ? "#2B1D2E" : t.colors.text }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingVertical: 28, gap: 14 },
  title: { fontFamily: brandFonts.h800, fontSize: 28, textAlign: "center" },
  sub: { fontFamily: brandFonts.body600, fontSize: 16, textAlign: "center", marginBottom: 12 },
  q: { fontFamily: brandFonts.h800, fontSize: 22, textAlign: "center", marginTop: 8 },
  opt: { borderRadius: 18, paddingVertical: 15, paddingHorizontal: 16, alignItems: "center", borderBottomWidth: 4 },
  optTxt: { fontFamily: brandFonts.h800, fontSize: 17, textAlign: "center" },
});
