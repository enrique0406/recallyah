import { useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, type Href } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChevronLeft } from "lucide-react-native";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { addDays, toDayKey, startOfWeek } from "../../src/domain/dates";
import { COINS_KEY } from "../../src/features/coins/api";
import { MIN_BET, RETOS_KEY, RETO_TYPES, createReto, retoError, type RetoType } from "../../src/features/ligas/retos";
/* eslint-disable @typescript-eslint/no-require-imports */
const GECKCOIN = require("../../assets/coins/geckcoin.png");
const GCOIN = require("../../assets/coins/gcoin.png");
/* eslint-enable @typescript-eslint/no-require-imports */

// Crear un reto (spec 5.3, campos de Oscar): nombre, tipo (con descripción),
// duración, monedas a apostar (mínimo 20 geckoins / 10 gcoins, sin máximo),
// jugadores y cuándo empieza. Al crearlo se cobra la apuesta y se abre el reto
// para compartir el enlace e invitar amigos.
const DURACIONES = [1, 3, 7, 14, 30];

export default function NuevoReto() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const styles = useMemo(() => makeStyles(t), [t]);

  const [nombre, setNombre] = useState("");
  const [tipo, setTipo] = useState<RetoType>("xp");
  const [meta, setMeta] = useState("300");
  const [dias, setDias] = useState(7);
  const [moneda, setMoneda] = useState<"geckcoin" | "gcoin">("geckcoin");
  const [apuesta, setApuesta] = useState("20");
  const [jugadores, setJugadores] = useState(2);
  const [inicio, setInicio] = useState<"manana" | "pasado" | "lunes">("manana");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startDay = useMemo(() => {
    const hoy = new Date();
    if (inicio === "manana") return toDayKey(addDays(hoy, 1));
    if (inicio === "pasado") return toDayKey(addDays(hoy, 2));
    return toDayKey(addDays(startOfWeek(hoy), 7));
  }, [inicio]);

  const bet = Number.parseInt(apuesta, 10) || 0;
  const valido = nombre.trim().length > 0 && bet >= MIN_BET[moneda] && (tipo !== "primero" || Number(meta) > 0);

  const crear = async () => {
    if (!valido || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await createReto({
        name: nombre.trim(),
        type: tipo,
        meta: tipo === "primero" ? Number(meta) : undefined,
        currency: moneda,
        bet,
        maxPlayers: jugadores,
        startDay,
        durationDays: tipo === "racha" ? undefined : dias,
      });
      void qc.invalidateQueries({ queryKey: RETOS_KEY });
      void qc.invalidateQueries({ queryKey: COINS_KEY });
      router.replace(`/reto/${r.id}` as unknown as Href);
    } catch (e) {
      setError(retoError(e, tr));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={tr("common.volver")}>
          <ChevronLeft size={26} color={t.colors.text} />
        </Pressable>
        <Text style={styles.barTitle}>{tr("liga.crear")}</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>{tr("liga.nombre")}</Text>
        <TextInput value={nombre} onChangeText={setNombre} maxLength={60} style={styles.input} placeholderTextColor={t.colors.textFaint} />

        <Text style={styles.label}>{tr("liga.tipo")}</Text>
        {RETO_TYPES.map((k) => (
          <Pressable key={k} onPress={() => setTipo(k)} style={[styles.opt, tipo === k && styles.optOn]} accessibilityRole="radio" accessibilityState={{ selected: tipo === k }}>
            <Text style={styles.optTitle}>{tr(`liga.t_${k}`)}</Text>
            <Text style={styles.optDesc}>{tr(`liga.d_${k}`)}</Text>
          </Pressable>
        ))}

        {tipo === "primero" ? (
          <>
            <Text style={styles.label}>{tr("liga.meta")}</Text>
            <TextInput value={meta} onChangeText={(v) => setMeta(v.replace(/\D/g, ""))} keyboardType="number-pad" style={styles.input} />
          </>
        ) : null}

        {tipo !== "racha" ? (
          <>
            <Text style={styles.label}>{tr("liga.duracion")}</Text>
            <View style={styles.chips}>
              {DURACIONES.map((d) => (
                <Chip key={d} label={tr("liga.dias", { count: d })} on={dias === d} onPress={() => setDias(d)} styles={styles} />
              ))}
            </View>
          </>
        ) : null}

        <Text style={styles.label}>{tr("liga.apuesta")}</Text>
        <View style={styles.chips}>
          {(["geckcoin", "gcoin"] as const).map((c) => (
            <Pressable
              key={c}
              onPress={() => {
                setMoneda(c);
                if (bet < MIN_BET[c]) setApuesta(String(MIN_BET[c]));
              }}
              style={[styles.chip, moneda === c && styles.chipOn]}
            >
              <Image source={c === "gcoin" ? GCOIN : GECKCOIN} style={{ width: 18, height: 18 }} />
              <Text style={styles.chipTxt}>{tr(`inventario.${c}`)}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput value={apuesta} onChangeText={(v) => setApuesta(v.replace(/\D/g, ""))} keyboardType="number-pad" style={styles.input} />
        <Text style={styles.hint}>{tr("liga.minimo", { n: MIN_BET[moneda] })}</Text>

        <Text style={styles.label}>{tr("liga.jugadores")}</Text>
        <View style={styles.stepper}>
          <Pressable onPress={() => setJugadores((n) => Math.max(2, n - 1))} style={styles.step} accessibilityLabel="−">
            <Text style={styles.stepTxt}>−</Text>
          </Pressable>
          <Text style={styles.stepN}>{jugadores}</Text>
          <Pressable onPress={() => setJugadores((n) => Math.min(20, n + 1))} style={styles.step} accessibilityLabel="+">
            <Text style={styles.stepTxt}>+</Text>
          </Pressable>
        </View>

        <Text style={styles.label}>{tr("liga.empieza")}</Text>
        <View style={styles.chips}>
          {(["manana", "pasado", "lunes"] as const).map((k) => (
            <Chip key={k} label={tr(`liga.${k}`)} on={inicio === k} onPress={() => setInicio(k)} styles={styles} />
          ))}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable onPress={() => void crear()} disabled={!valido || busy} style={[styles.cta, (!valido || busy) && { opacity: 0.5 }]} accessibilityRole="button">
          {busy ? <ActivityIndicator color="#2B1D2E" /> : <Text style={styles.ctaTxt}>{tr("liga.crearBtn")}</Text>}
        </Pressable>
        <Text style={[styles.hint, { textAlign: "center" }]}>{tr("liga.reglas")}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Chip({ label, on, onPress, styles }: { label: string; on: boolean; onPress: () => void; styles: Styles }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
      <Text style={styles.chipTxt}>{label}</Text>
    </Pressable>
  );
}

type Styles = ReturnType<typeof makeStyles>;
const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 8 },
    barTitle: { fontFamily: brandFonts.h800, fontSize: 20, color: t.colors.text },
    body: { padding: 16, gap: 8, paddingBottom: 48 },
    label: { fontFamily: brandFonts.h700, fontSize: 12, letterSpacing: 0.5, color: t.colors.textFaint, textTransform: "uppercase", marginTop: 10 },
    input: {
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 12,
      fontFamily: brandFonts.body600,
      fontSize: 16,
      color: t.colors.text,
      backgroundColor: t.colors.surface,
    },
    opt: { borderWidth: 2, borderColor: t.colors.border, borderRadius: 14, padding: 12, gap: 2, backgroundColor: t.colors.surface },
    optOn: { borderColor: t.colors.accent },
    optTitle: { fontFamily: brandFonts.h800, fontSize: 15, color: t.colors.text },
    optDesc: { fontFamily: brandFonts.body500, fontSize: 13, color: t.colors.textFaint },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 2, borderColor: t.colors.border, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14, backgroundColor: t.colors.surface },
    chipOn: { borderColor: t.colors.accent, backgroundColor: t.colors.surface2 },
    chipTxt: { fontFamily: brandFonts.h700, fontSize: 14, color: t.colors.text },
    hint: { fontFamily: brandFonts.body500, fontSize: 12, color: t.colors.textFaint },
    stepper: { flexDirection: "row", alignItems: "center", gap: 18 },
    step: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: t.colors.border, alignItems: "center", justifyContent: "center" },
    stepTxt: { fontFamily: brandFonts.h800, fontSize: 22, color: t.colors.text },
    stepN: { fontFamily: brandFonts.h800, fontSize: 22, color: t.colors.text, minWidth: 30, textAlign: "center" },
    error: { fontFamily: brandFonts.body600, fontSize: 13, color: "#C0392B", marginTop: 8 },
    cta: { marginTop: 16, alignItems: "center", backgroundColor: "#F2B705", borderRadius: 999, paddingVertical: 16, borderBottomWidth: 4, borderBottomColor: "#C99400" },
    ctaTxt: { fontFamily: brandFonts.h800, fontSize: 17, color: "#2B1D2E" },
  });
