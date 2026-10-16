import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { ChevronLeft } from "lucide-react-native";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { Button } from "../../src/components/Button";
import { CreateSheet, type CreateSheetDefaults } from "../../src/features/routines/CreateSheet";
import { useRoutines } from "../../src/features/routines/useRoutines";
import { useAuth } from "../../src/auth/AuthContext";
import { api } from "../../src/lib/api";
import { dialogError } from "../../src/shell/dialog";
import { showPro, usePlan } from "../../src/features/config/pro";
import { normalizeTagName } from "../../src/domain/tags";
import {
  CATEGORIA_SLUG,
  CATEGORIAS,
  METAS_PREDEFINIDAS_POR_CATEGORIA,
  MOMENTOS_DEL_DIA,
  OBSTACULOS_POR_CATEGORIA,
  TAG_POR_CATEGORIA,
  type Categoria,
  type MomentoDelDia,
  type Obstaculo,
  type Recomendacion,
  diasRespaldo,
  generarRecomendaciones,
  getInsignia,
  parseRangoHora,
  slugMomento,
  slugObstaculo,
} from "../../src/features/onboarding/rules";
import { sameHabitText, step6Copy } from "../../src/features/onboarding/status";
import { writeLocalOnboarding } from "../../src/features/onboarding/localProfile";
import { playTap } from "../../src/lib/sound";
import type { OnboardingProfile } from "@recallyah/schemas";

// Oscar (15 oct): 1 = "¿Qué quiere ser?" … 6 = hábitos sugeridos, 7 = Pro o gratis.
const STEPS = 7;

export default function OnboardingScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { setUser } = useAuth();
  const { active, tags, isLoading } = useRoutines();
  const { canAddItems } = usePlan();

  const [step, setStep] = useState(1);
  const [plan, setPlan] = useState<"pro" | "gratis" | null>(null);
  const [categoria, setCategoria] = useState<Categoria | null>(null);
  const [obstaculo, setObstaculo] = useState<Obstaculo | null>(null);
  const [metaPreset, setMetaPreset] = useState<string | null>(null);
  const [metaLibre, setMetaLibre] = useState("");
  const [usandoOtraMeta, setUsandoOtraMeta] = useState(false);
  const [momentoDia, setMomentoDia] = useState<MomentoDelDia | null>(null);
  const [diasPorSemana, setDiasPorSemana] = useState(3);
  const [saving, setSaving] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetDefaults, setSheetDefaults] = useState<CreateSheetDefaults>({});
  const [preferredTagColors, setPreferredTagColors] = useState<Record<string, string>>({});
  const [addedRecIds, setAddedRecIds] = useState<string[]>([]);
  const [sessionCreated, setSessionCreated] = useState(0);
  const [pendingRecId, setPendingRecId] = useState<string | null>(null);

  const tag = categoria ? TAG_POR_CATEGORIA[categoria] : null;
  const recomendaciones =
    categoria && obstaculo && momentoDia
      ? generarRecomendaciones(categoria, obstaculo, momentoDia, diasPorSemana)
      : [];
  const insignia = categoria && momentoDia ? getInsignia(categoria, momentoDia) : "";
  const insigniaLabel =
    categoria && momentoDia
      ? `${tr(`onboarding.arquetipos.${CATEGORIA_SLUG[categoria]}`)} ${tr(
          `onboarding.adjetivos.${slugMomento(momentoDia)}`,
        )}`
      : "";

  const metaTresMeses = usandoOtraMeta ? metaLibre.trim() : (metaPreset ?? "").trim();
  const snapshotReady = !isLoading;
  const createEnabled = snapshotReady;
  const listCopy = step6Copy(snapshotReady, active.length);

  const canContinue =
    (step === 1 && !!categoria) ||
    (step === 2 && !!obstaculo) ||
    (step === 3 && metaTresMeses.length > 0) ||
    (step === 4 && !!momentoDia) ||
    step === 5 ||
    step === 6 ||
    (step === 7 && !!plan);

  const goNext = () => {
    if (!canContinue || saving) return;
    if (step < STEPS) setStep((s) => s + 1);
  };

  const finish = async () => {
    if (!categoria || !obstaculo || !momentoDia || saving) return;
    setSaving(true);
    const ahora = new Date().toISOString();
    const profile: OnboardingProfile = {
      categoria,
      obstaculo,
      metaTresMeses,
      momentoDia,
      diasPorSemana,
      insignia,
      completadoEn: ahora,
      cicloInicio: ahora,
      cicloDias: 90,
    };
    try {
      const updated = await api.updateProfile({ onboardingProfile: profile });
      const saved = updated.onboardingProfile;
      if (!saved) {
        dialogError(tr("common.ups"), tr("onboarding.errorGuardar"));
        return;
      }
      if (updated.id) await writeLocalOnboarding(updated.id, saved);
      setUser({ ...updated, onboardingProfile: saved, onboardingCompletado: true });
      // Eligió empezar con Pro: se abre la hoja de Pro de siempre (compra).
      if (plan === "pro") setTimeout(() => showPro(null), 600);
    } catch {
      dialogError(tr("common.ups"), tr("onboarding.errorGuardar"));
    } finally {
      setSaving(false);
    }
  };

  const openCreate = (rec?: Recomendacion) => {
    if (!tag || !snapshotReady) return;
    if (rec && addedRecIds.includes(rec.id)) return;
    if (!canAddItems()) return;
    const name = normalizeTagName(tag.nombre);
    setPreferredTagColors({ [name]: tag.color });
    setPendingRecId(rec?.id ?? null);
    if (rec) {
      const rango = parseRangoHora(rec.rangoHoraSugerido);
      setSheetDefaults({
        text: tr(rec.i18nKey, { defaultValue: rec.titulo }),
        tags: [name],
        startTime: rango?.startTime,
        endTime: rango?.endTime,
        days: diasRespaldo(rec.diasSugeridos),
        kind: "habit",
        daysPerWeek: rec.diasSugeridos,
      });
    } else {
      setSheetDefaults({ tags: [name], kind: "habit", daysPerWeek: diasPorSemana });
    }
    setSheetOpen(true);
  };

  const openCreateMine = () => openCreate();

  const titleFor = () => {
    switch (step) {
      case 1:
        return tr("modales.queSerTitulo");
      case 7:
        return tr("modales.planTitulo");
      case 2:
        return tr("onboarding.obstaculo.titulo");
      case 3:
        return tr("onboarding.meta.titulo");
      case 4:
        return tr("onboarding.ritmo.titulo");
      case 5:
        return tr("onboarding.insignia.titulo");
      default:
        if (listCopy === "loading") return tr("onboarding.resultados.tituloCargando");
        return tr(
          listCopy === "existing"
            ? "onboarding.resultados.tituloExistente"
            : "onboarding.resultados.titulo",
        );
    }
  };

  const subtitleFor = () => {
    switch (step) {
      case 1:
        return tr("modales.queSerSub");
      case 7:
        return tr("modales.planSub");
      case 2:
        return tr("onboarding.obstaculo.subtitulo");
      case 3:
        return tr("onboarding.meta.subtitulo");
      case 4:
        return tr("onboarding.ritmo.subtitulo");
      case 5:
        return tr("onboarding.insignia.subtitulo");
      default:
        if (listCopy === "loading") return tr("onboarding.resultados.esperandoDatos");
        return tr(
          listCopy === "existing"
            ? "onboarding.resultados.subtituloExistente"
            : "onboarding.resultados.subtitulo",
        );
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.top}>
        {step > 1 ? (
          <Pressable
            onPress={() => {
              playTap();
              setStep((s) => s - 1);
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={tr("common.volver")}
            style={styles.back}
          >
            <ChevronLeft size={22} color={t.colors.text} />
          </Pressable>
        ) : (
          <View style={styles.back} />
        )}
        <Text style={styles.progress}>
          {tr("onboarding.progreso", { current: step, total: STEPS })}
        </Text>
        <View style={styles.back} />
      </View>

      <View style={styles.dots}>
        {Array.from({ length: STEPS }, (_, i) => (
          <View key={i} style={[styles.dot, i < step && styles.dotOn]} />
        ))}
      </View>

      <Text style={styles.title}>{titleFor()}</Text>
      <Text style={styles.sub}>{subtitleFor()}</Text>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {step === 1 &&
          CATEGORIAS.map((c) => (
            <OptionCard
              key={c}
              label={`${tr(`onboarding.arquetipos.${CATEGORIA_SLUG[c]}`)} · ${tr(`onboarding.categorias.${CATEGORIA_SLUG[c]}`)}`}
              selected={categoria === c}
              onPress={() => {
                setCategoria(c);
                setObstaculo(null);
                setMetaPreset(null);
                setUsandoOtraMeta(false);
                setMetaLibre("");
              }}
              styles={styles}
            />
          ))}

        {step === 2 &&
          categoria &&
          OBSTACULOS_POR_CATEGORIA[categoria].map((o) => (
            <OptionCard
              key={o}
              label={tr(`onboarding.obstaculos.${slugObstaculo(o)}`)}
              selected={obstaculo === o}
              onPress={() => setObstaculo(o)}
              styles={styles}
            />
          ))}

        {step === 3 && categoria && (
          <>
            {METAS_PREDEFINIDAS_POR_CATEGORIA[categoria].map((m, i) => (
              <OptionCard
                key={m}
                label={tr(`onboarding.metas.${CATEGORIA_SLUG[categoria]}.${i}`, {
                  defaultValue: m,
                })}
                selected={!usandoOtraMeta && metaPreset === m}
                onPress={() => {
                  setUsandoOtraMeta(false);
                  setMetaPreset(m);
                }}
                styles={styles}
              />
            ))}
            <OptionCard
              label={tr("onboarding.meta.otra")}
              selected={usandoOtraMeta}
              onPress={() => {
                setUsandoOtraMeta(true);
                setMetaPreset(null);
              }}
              styles={styles}
            />
            {usandoOtraMeta && (
              <TextInput
                style={styles.input}
                value={metaLibre}
                onChangeText={setMetaLibre}
                placeholder={tr("onboarding.meta.placeholder")}
                placeholderTextColor={t.colors.textFaint}
                maxLength={200}
              />
            )}
          </>
        )}

        {step === 4 && (
          <>
            <Text style={styles.section}>{tr("onboarding.ritmo.momento")}</Text>
            {MOMENTOS_DEL_DIA.map((m) => (
              <OptionCard
                key={m}
                label={tr(`onboarding.momentos.${slugMomento(m)}`)}
                selected={momentoDia === m}
                onPress={() => setMomentoDia(m)}
                styles={styles}
              />
            ))}
            <Text style={styles.section}>{tr("onboarding.ritmo.dias")}</Text>
            <View style={styles.chipRow}>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => {
                const on = diasPorSemana === n;
                return (
                  <Pressable
                    key={n}
                    style={[styles.chip, on && styles.chipOn]}
                    onPress={() => {
                      playTap();
                      setDiasPorSemana(n);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={tr("onboarding.ritmo.diasN", { n })}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{n}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {step === 5 && (
          <View style={styles.badgeCard}>
            <Text style={styles.badgeKicker}>{tr("onboarding.insignia.kicker")}</Text>
            <Text style={styles.badgeTitle}>{insigniaLabel}</Text>
            <Text style={styles.badgeBody}>{tr("onboarding.insignia.cuerpo")}</Text>
          </View>
        )}

        {step === 6 && (
          <>
            {recomendaciones.map((rec) => {
              const recTitle = tr(rec.i18nKey, { defaultValue: rec.titulo });
              const alreadyThere = active.some(
                (it) => sameHabitText(it.text, recTitle) || sameHabitText(it.text, rec.titulo),
              );
              const added = addedRecIds.includes(rec.id) || alreadyThere;
              return (
                <View key={rec.id} style={styles.recCard}>
                  <Text style={styles.recTitle}>
                    {tr(rec.i18nKey, { defaultValue: rec.titulo })}
                  </Text>
                  <Text style={styles.recMeta}>
                    {rec.rangoHoraSugerido
                      ? tr("onboarding.resultados.horario", { rango: rec.rangoHoraSugerido })
                      : tr("onboarding.resultados.sinHorario")}
                    {" · "}
                    {tr("onboarding.resultados.frecuencia", { n: rec.diasSugeridos })}
                  </Text>
                  {added ? (
                    <Text style={styles.addBtnText}>{tr("onboarding.resultados.agregado")}</Text>
                  ) : (
                    <Pressable
                      style={({ pressed }) => [
                        styles.addBtn,
                        pressed && styles.addBtnPressed,
                        !createEnabled && styles.addBtnDisabled,
                      ]}
                      onPress={() => {
                        playTap();
                        openCreate(rec);
                      }}
                      disabled={!createEnabled}
                      accessibilityRole="button"
                    >
                      <Text style={styles.addBtnText}>{tr("onboarding.resultados.agregar")}</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
            <Pressable
              style={({ pressed }) => [
                styles.mineBtn,
                pressed && styles.mineBtnPressed,
                !createEnabled && styles.addBtnDisabled,
              ]}
              onPress={() => {
                playTap();
                openCreateMine();
              }}
              disabled={!createEnabled}
              accessibilityRole="button"
            >
              <Text style={styles.mineBtnText}>{tr("onboarding.resultados.crearMia")}</Text>
            </Pressable>
          </>
        )}

        {step === 7 && (
          <>
            <OptionCard
              label={`${tr("modales.planPro")} — ${tr("modales.planProSub")}`}
              selected={plan === "pro"}
              onPress={() => setPlan("pro")}
              styles={styles}
            />
            <OptionCard
              label={`${tr("modales.planGratis")} — ${tr("modales.planGratisSub")}`}
              selected={plan === "gratis"}
              onPress={() => setPlan("gratis")}
              styles={styles}
            />
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {step < STEPS ? (
          <Button title={tr("common.continuar")} onPress={goNext} disabled={!canContinue} />
        ) : (
          <Button
            title={tr("onboarding.resultados.empezar")}
            onPress={() => void finish()}
            loading={saving}
            disabled={!canContinue}
          />
        )}
      </View>

      <CreateSheet
        visible={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setPendingRecId(null);
        }}
        nextOrder={active.length + sessionCreated}
        tags={tags}
        defaults={sheetDefaults}
        preferredTagColors={preferredTagColors}
        onSaved={() => {
          setSessionCreated((n) => n + 1);
          if (pendingRecId && !addedRecIds.includes(pendingRecId)) {
            setAddedRecIds((ids) => [...ids, pendingRecId]);
          }
          setPendingRecId(null);
        }}
      />
    </SafeAreaView>
  );
}

function OptionCard({
  label,
  selected,
  onPress,
  styles,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <Pressable
      onPress={() => {
        playTap();
        onPress();
      }}
      style={[styles.option, selected && styles.optionOn]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={[styles.optionText, selected && styles.optionTextOn]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    flex: { flex: 1 },
    top: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: t.spacing.md,
      paddingTop: t.spacing.sm,
    },
    back: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
    progress: {
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.h700,
      color: t.colors.textFaint,
      letterSpacing: 0.4,
    },
    dots: {
      flexDirection: "row",
      gap: 6,
      justifyContent: "center",
      marginTop: t.spacing.sm,
      marginBottom: t.spacing.md,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: t.colors.surface2,
    },
    dotOn: { backgroundColor: t.colors.accent },
    title: {
      fontSize: t.fontSize.title,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      paddingHorizontal: t.spacing.lg,
      letterSpacing: -0.4,
    },
    sub: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
      paddingHorizontal: t.spacing.lg,
      marginTop: 6,
      marginBottom: t.spacing.md,
    },
    body: { paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.xl, gap: 10 },
    option: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.md,
      paddingVertical: 14,
      paddingHorizontal: t.spacing.lg,
    },
    optionOn: {
      borderColor: t.colors.accent,
      borderBottomColor: t.colors.accentDeep,
      backgroundColor: t.colors.accentSoft,
    },
    optionText: {
      fontSize: t.fontSize.card,
      fontFamily: brandFonts.body600,
      color: t.colors.text,
    },
    optionTextOn: { fontFamily: brandFonts.h700, color: t.colors.accentText },
    input: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      paddingHorizontal: t.spacing.lg,
      paddingVertical: 12,
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: t.colors.text,
    },
    section: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      color: t.colors.textFaint,
      letterSpacing: 0.6,
      marginTop: t.spacing.sm,
    },
    chipRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
    chip: {
      minWidth: 40,
      height: 40,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 12,
    },
    chipOn: { backgroundColor: t.colors.accent },
    chipText: { fontSize: 15, fontFamily: brandFonts.h700, color: t.colors.textSoft },
    chipTextOn: { color: t.colors.onAccent },
    badgeCard: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.accentDeep,
      borderRadius: t.radius.lg,
      padding: t.spacing.xl,
      gap: 10,
      ...t.shadow.card,
    },
    badgeKicker: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      color: t.colors.textFaint,
      letterSpacing: 0.6,
      textTransform: "uppercase",
    },
    badgeTitle: {
      fontSize: t.fontSize.title,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      letterSpacing: -0.4,
    },
    badgeBody: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
      lineHeight: 22,
    },
    recCard: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.md,
      padding: t.spacing.lg,
      gap: 8,
    },
    recTitle: {
      fontSize: t.fontSize.card,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
    },
    recMeta: {
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
    },
    addBtn: {
      alignSelf: "flex-start",
      marginTop: 4,
      backgroundColor: t.colors.accentSoft,
      borderRadius: t.radius.sm,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    addBtnPressed: { opacity: 0.8 },
    addBtnDisabled: { opacity: 0.45 },
    addBtnText: {
      fontSize: 14,
      fontFamily: brandFonts.h700,
      color: t.colors.accentText,
    },
    mineBtn: {
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      paddingVertical: 14,
      alignItems: "center",
      backgroundColor: t.colors.surface2,
    },
    mineBtnPressed: { backgroundColor: t.colors.accentSoft },
    mineBtnText: {
      fontSize: 15,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
    },
    footer: { paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.md, paddingTop: 8 },
  });
