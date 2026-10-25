import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Defs, LinearGradient as SvgGradient, Rect, Stop } from "react-native-svg";
import { Dumbbell, Gift, PencilLine, Sparkles, type LucideIcon } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ApiError } from "@recallyah/api-client";
import { api } from "../../src/lib/api";
import { useAuth } from "../../src/auth/AuthContext";
import { setPendingGym } from "../../src/features/gym/pendingGym";
import { SNAPSHOT_KEY } from "../../src/features/habits/api";
import { CardModal, ModalButton, ModalText, ModalTitle } from "../../src/shell/CardModal";
import { vibrar } from "../../src/lib/sound";
import { brandFonts } from "../../src/theme/fonts";
import { useTheme } from "../../src/theme/useTheme";

// QR del gimnasio, lado de la app (spec 1.4 + modales 8, 9 y 10 de la Parte 7).
// recallyah://gym/<token> (el QR del panel lleva a recallyah.com/gym/<token>).
// Sin sesión: guarda el token y manda a iniciar sesión; al entrar vuelve acá.
// Con sesión (Oscar, 15 oct): se salta el cuestionario normal y se pregunta
// UNA sola pregunta (¿quiere la rutina del gym?) → canje. El objetivo ya no se
// pregunta: eso lo conversa el gimnasio en el mostrador (Oscar, 17 oct). Si su correo está
// en la lista del gym recibe el Pro ya; si no, queda una solicitud para el
// gimnasio (el resultado le llega al entrar, ver GymStatusSync).
// Diseño (Oscar, 17 oct): cabecera con el degradado de Pro, insignia, gecko
// un mensaje motivador (sin gecko) y dos tarjetas grandes. SIN sonido: solo vibra.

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
  const insets = useSafeAreaInsets();
  const { t: tr, i18n } = useTranslation();
  const [busy, setBusy] = useState<"rutinas" | "mias" | null>(null);
  const [res, setRes] = useState<Resultado | null>(null);
  const [hero, setHero] = useState({ w: 0, h: 0 });

  const float = useSharedValue(0);
  useEffect(() => {
    float.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [float]);
  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -3 + float.value * 6 }, { scale: 1 + float.value * 0.03 }],
  }));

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
    // El dato en caché puede estar viejo: si el servidor ya dice que NO está canjeado, se limpia.
    else if (data) setRes((r) => (r?.tipo === "canjeado" ? null : r));
    if (isError) setRes({ tipo: "invalido" });
  }, [data, isError]);

  async function canjear(rutinas: boolean) {
    setBusy(rutinas ? "rutinas" : "mias");
    try {
      const r = await api.request<{ estado: "aprobado" | "pendiente" | "rechazado"; gym: string; vence?: string }>("/gym-join", {
        method: "POST",
        body: { token, rutinas },
      });
      // Sin cuestionario normal: el servidor ya le puso su perfil; refrescar.
      const me = await api.me().catch(() => null);
      if (me) setUser(me);
      void qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });
      if (r.estado === "aprobado" && r.vence) {
        vibrar("personaje");
        setRes({ tipo: "ok", vence: r.vence });
      } else {
        vibrar("modal-abre");
        setRes(r.estado === "rechazado" ? { tipo: "rechazado", gym: r.gym } : { tipo: "pendiente", gym: r.gym });
      }
    } catch (e) {
      const st = e instanceof ApiError ? e.status : 0;
      setRes(st === 409 ? { tipo: "canjeado" } : { tipo: "invalido" });
      vibrar("aviso");
    } finally {
      setBusy(null);
    }
  }

  const salir = () => {
    setPendingGym(null);
    router.replace("/" as unknown as Href);
  };

  const fecha = (day: string) =>
    new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${day}T12:00:00`));

  return (
    <View style={[styles.safe, { backgroundColor: t.colors.bg }]}>
      {!user || (!data && !res) ? (
        <ActivityIndicator style={{ flex: 1 }} color={t.colors.accent} />
      ) : (
        <View style={styles.scroll}>
          <View style={styles.hero} onLayout={(e) => setHero({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
            {/* Medido en píxeles (igual que la hoja Pro): con % el SVG no cubría los bordes en Android. */}
            <Svg style={StyleSheet.absoluteFill} width={hero.w} height={hero.h}>
              <Defs>
                <SvgGradient id="gymHero" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#F2B705" />
                  <Stop offset="0.38" stopColor="#FF6FA5" />
                  <Stop offset="0.72" stopColor="#8B5CF6" />
                  <Stop offset="1" stopColor="#38BDF8" />
                </SvgGradient>
              </Defs>
              <Rect x={0} y={0} width={hero.w} height={hero.h} fill="url(#gymHero)" />
            </Svg>
            <View style={[styles.heroIn, { paddingTop: insets.top + 10 }]}>
              <View style={styles.proBadge}>
                <Sparkles size={14} color="#2B1D2E" />
                <Text style={styles.proBadgeTxt}>RECALLYAH PRO</Text>
              </View>
              <Animated.Text style={[styles.motiva, floatStyle]}>{tr("modales.gymMotiva")}</Animated.Text>
              <Text style={styles.title}>{tr("modales.gymRegala", { gym: data?.gym.name ?? "" })}</Text>
              <View style={styles.freeChip}>
                <Gift size={15} color="#FFFFFF" />
                <Text style={styles.freeChipTxt}>{tr("modales.gymMesGratis")}</Text>
              </View>
            </View>
          </View>

          <Animated.View entering={FadeInDown.duration(320)} style={styles.panel}>
            <Text style={[styles.q, { color: t.colors.text }]}>{tr("modales.gymRutinaTitulo")}</Text>
            <Text style={[styles.sub, { color: t.colors.textFaint }]}>{tr("modales.gymRutinaSub")}</Text>
            <Animated.View entering={FadeInDown.delay(120).springify().damping(14)}>
              <Opcion
                label={tr("modales.gymRutinaSi")}
                sub={tr("modales.gymRutinaSiSub")}
                primary
                icon={Dumbbell}
                busy={busy === "rutinas"}
                disabled={!!busy}
                onPress={() => void canjear(true)}
              />
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(220).springify().damping(14)}>
              <Opcion
                label={tr("modales.gymRutinaNo")}
                sub={tr("modales.gymRutinaNoSub")}
                icon={PencilLine}
                busy={busy === "mias"}
                disabled={!!busy}
                onPress={() => void canjear(false)}
              />
            </Animated.View>
          </Animated.View>
        </View>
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
    </View>
  );
}

function Opcion({
  label,
  sub,
  primary,
  icon: Icon,
  busy,
  disabled,
  onPress,
}: {
  label: string;
  sub: string;
  primary?: boolean;
  icon: LucideIcon;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  const ink = primary ? "#2B1D2E" : t.colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.opt,
        primary
          ? { backgroundColor: "#F2B705", borderBottomColor: "#C99400" }
          : { backgroundColor: t.colors.surface, borderColor: t.colors.border, borderWidth: 2, borderBottomColor: t.colors.cardLip },
        pressed && { transform: [{ translateY: 3 }], borderBottomWidth: 2 },
        disabled && !busy && { opacity: 0.5 },
      ]}
      accessibilityRole="button"
    >
      <View style={[styles.optIcon, { backgroundColor: primary ? "rgba(43,29,46,0.14)" : t.colors.surface2 }]}>
        {busy ? <ActivityIndicator color={ink} /> : <Icon size={22} color={ink} strokeWidth={2.4} />}
      </View>
      <View style={styles.optBody}>
        <Text style={[styles.optTxt, { color: ink }]}>{label}</Text>
        <Text style={[styles.optSub, { color: primary ? "rgba(43,29,46,0.72)" : t.colors.textFaint }]}>{sub}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flex: 1, paddingBottom: 24 },
  hero: { borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: "hidden" },
  heroIn: { alignItems: "center", paddingHorizontal: 24, paddingBottom: 14, gap: 6 },
  motiva: {
    fontFamily: brandFonts.h800,
    fontSize: 22,
    lineHeight: 27,
    textAlign: "center",
    color: "#FFFFFF",
    marginTop: 4,
    textShadowColor: "rgba(43,29,46,0.4)",
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 8,
  },
  proBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#FFFBF2", borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
  proBadgeTxt: { fontFamily: brandFonts.h800, fontSize: 12, letterSpacing: 1.2, color: "#2B1D2E" },
  title: {
    fontFamily: brandFonts.h700,
    fontSize: 15,
    lineHeight: 19,
    textAlign: "center",
    color: "#FFFFFF",
    textShadowColor: "rgba(43,29,46,0.35)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  freeChip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(43,29,46,0.38)", borderRadius: 999, paddingVertical: 4, paddingHorizontal: 12 },
  freeChipTxt: { fontFamily: brandFonts.h700, fontSize: 13, color: "#FFFFFF" },
  panel: { paddingHorizontal: 18, paddingTop: 16, gap: 10 },
  sub: { fontFamily: brandFonts.body600, fontSize: 13, textAlign: "center", marginTop: -6, marginBottom: 2 },
  q: { fontFamily: brandFonts.h800, fontSize: 20, textAlign: "center" },
  opt: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 18, paddingVertical: 11, paddingHorizontal: 14, borderBottomWidth: 4 },
  optIcon: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  optBody: { flex: 1, gap: 2 },
  optTxt: { fontFamily: brandFonts.h800, fontSize: 15, lineHeight: 19 },
  optSub: { fontFamily: brandFonts.body600, fontSize: 12, lineHeight: 15 },
});
