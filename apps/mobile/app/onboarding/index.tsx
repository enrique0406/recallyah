import { useEffect, useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { Check, ChevronLeft, Sparkles } from "lucide-react-native";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { Button } from "../../src/components/Button";
import { CreateSheet, type CreateSheetDefaults } from "../../src/features/routines/CreateSheet";
import { useRoutines } from "../../src/features/routines/useRoutines";
import { useAuth } from "../../src/auth/AuthContext";
import { api } from "../../src/lib/api";
import { dialogError } from "../../src/shell/dialog";
import { FREE_KIND_LIMITS, FREE_LIMITS, PRO_AI_DAILY, showPro, usePlan } from "../../src/features/config/pro";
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
// eslint-disable-next-line @typescript-eslint/no-require-imports
const LOGO = require("../../assets/icon.png");

export default function OnboardingScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { user, setUser } = useAuth();
  const { active, tags, isLoading } = useRoutines();
  const { canAddItems } = usePlan();

  const [welcome, setWelcome] = useState(true);
  const [step, setStep] = useState(1);
  const [cicloDias, setCicloDias] = useState<7 | 15 | 30 | 90>(90);
  // Lo ideal es que arranque con Pro: viene preseleccionado, pero puede cambiarlo.
  const [plan, setPlan] = useState<"pro" | "gratis" | null>("pro");
  // Preguntas de varias respuestas (Oscar, 16 oct): enfoques, obstáculos y momentos.
  // El perfil guardado sigue usando la primera elegida como principal.
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [obstaculos, setObstaculos] = useState<Obstaculo[]>([]);
  const [momentos, setMomentos] = useState<MomentoDelDia[]>([]);
  const categoria = categorias[0] ?? null;
  const obstaculo = obstaculos[0] ?? null;
  const [metaPreset, setMetaPreset] = useState<string | null>(null);
  const [metaLibre, setMetaLibre] = useState("");
  const [usandoOtraMeta, setUsandoOtraMeta] = useState(false);
  const momentoDia = momentos[0] ?? null;
  const [diasPorSemana, setDiasPorSemana] = useState(3);
  const [saving, setSaving] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetDefaults, setSheetDefaults] = useState<CreateSheetDefaults>({});
  const [preferredTagColors, setPreferredTagColors] = useState<Record<string, string>>({});
  const [addedRecIds, setAddedRecIds] = useState<string[]>([]);
  const [sessionCreated, setSessionCreated] = useState(0);
  const [pendingRecId, setPendingRecId] = useState<string | null>(null);

  const tag = categoria ? TAG_POR_CATEGORIA[categoria] : null;
  const recomendaciones: Recomendacion[] =
    categorias.length && obstaculos.length && momentos.length
      ? categorias.flatMap((c) => {
          const propios = obstaculos.filter((o) => OBSTACULOS_POR_CATEGORIA[c].includes(o));
          const lista = propios.length ? propios : [obstaculos[0]];
          const out = generarRecomendaciones(c, lista[0], momentos[0], diasPorSemana);
          lista.slice(1).forEach((o, i) => {
            generarRecomendaciones(c, o, momentos[(i + 1) % momentos.length], diasPorSemana)
              .filter((r) => r.origen === "antidoto")
              .forEach((r) => {
                if (out.some((x) => x.titulo === r.titulo)) return;
                out.push({ ...r, id: `${r.id}-${slugObstaculo(o)}` });
              });
          });
          return out;
        })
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
    (step === 1 && categorias.length > 0) ||
    (step === 2 && obstaculos.length > 0) ||
    (step === 3 && metaTresMeses.length > 0) ||
    (step === 4 && momentos.length > 0) ||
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
      cicloDias,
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
    const tg = rec ? { nombre: rec.tagNombre, color: rec.tagColor } : tag;
    if (!tg || !snapshotReady) return;
    if (rec && addedRecIds.includes(rec.id)) return;
    if (!canAddItems()) return;
    const name = normalizeTagName(tg.nombre);
    setPreferredTagColors({ [name]: tg.color });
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

  if (welcome) {
    const nombre = (user?.name ?? "").trim().split(/\s+/)[0] ?? "";
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.welcome}>
          <Animated.View entering={FadeInDown.duration(700).easing(SOFT)}>
            <Image source={LOGO} style={styles.welcomeLogo} />
          </Animated.View>
          <Animated.Text entering={FadeInDown.duration(700).delay(250).easing(SOFT)} style={styles.welcomeTitle}>
            {nombre ? tr("onboarding.bienvenida.titulo", { name: nombre }) : tr("onboarding.bienvenida.tituloSin")}
          </Animated.Text>
          <Animated.Text entering={FadeInDown.duration(700).delay(500).easing(SOFT)} style={styles.welcomeSub}>
            {tr("onboarding.bienvenida.sub")}
          </Animated.Text>
        </View>
        <Animated.View entering={FadeInDown.duration(600).delay(800).easing(SOFT)} style={styles.footer}>
          <Button title={tr("onboarding.bienvenida.comenzar")} onPress={() => setWelcome(false)} />
        </Animated.View>
      </SafeAreaView>
    );
  }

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

      <Animated.View key={step} entering={FadeInDown.duration(420).easing(Easing.out(Easing.cubic))}>
        <Text style={styles.title}>{titleFor()}</Text>
        <Text style={styles.sub}>
          {subtitleFor()}
          {MULTI_STEPS.includes(step) ? ` ${tr("onboarding.variasHint", { defaultValue: "Puede elegir varias." })}` : ""}
        </Text>
      </Animated.View>

      {step === 7 ? (
        <View style={styles.planOuter}>
          <PlanStep plan={plan} setPlan={setPlan} styles={styles} />
        </View>
      ) : (
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {step === 1 &&
          CATEGORIAS.map((c, i) => (
            <OptionCard
              key={c}
              index={i}
              multi
              label={`${tr(`onboarding.arquetipos.${CATEGORIA_SLUG[c]}`)} · ${tr(`onboarding.categorias.${CATEGORIA_SLUG[c]}`)}`}
              selected={categorias.includes(c)}
              onPress={() => {
                const next = toggle(categorias, c);
                setCategorias(next);
                const validos = obstaculosDe(next);
                setObstaculos((o) => o.filter((x) => validos.includes(x)));
                const metas = next.flatMap((k) => METAS_PREDEFINIDAS_POR_CATEGORIA[k] as readonly string[]);
                if (metaPreset && !metas.includes(metaPreset)) setMetaPreset(null);
              }}
              styles={styles}
            />
          ))}

        {step === 2 &&
          obstaculosDe(categorias).map((o, i) => (
            <OptionCard
              key={o}
              index={i}
              multi
              label={tr(`onboarding.obstaculos.${slugObstaculo(o)}`)}
              selected={obstaculos.includes(o)}
              onPress={() => setObstaculos(toggle(obstaculos, o))}
              styles={styles}
            />
          ))}

        {step === 3 && categorias.length > 0 && (
          <>
            {categorias.flatMap((c) =>
              METAS_PREDEFINIDAS_POR_CATEGORIA[c].map((m, i) => (
                <OptionCard
                  key={`${c}-${m}`}
                  index={i}
                  label={tr(`onboarding.metas.${CATEGORIA_SLUG[c]}.${i}`, {
                    defaultValue: m,
                  })}
                  selected={!usandoOtraMeta && metaPreset === m}
                  onPress={() => {
                    setUsandoOtraMeta(false);
                    setMetaPreset(m);
                  }}
                  styles={styles}
                />
              )),
            )}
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
            <Text style={styles.section}>{tr("onboarding.duracion.titulo")}</Text>
            <View style={[styles.chipRow, { flexWrap: "nowrap" }]}>
              {([7, 15, 30, 90] as const).map((n) => {
                const on = cicloDias === n;
                return (
                  <Pressable
                    key={n}
                    style={[styles.chip, { flex: 1, paddingHorizontal: 4 }, on && styles.chipOn]}
                    onPress={() => {
                      playTap();
                      setCicloDias(n);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{tr("onboarding.duracion.dias", { n })}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {step === 4 && (
          <>
            <Text style={styles.section}>{tr("onboarding.ritmo.momento")}</Text>
            {MOMENTOS_DEL_DIA.map((m, i) => (
              <OptionCard
                key={m}
                index={i}
                multi
                label={tr(`onboarding.momentos.${slugMomento(m)}`)}
                selected={momentos.includes(m)}
                onPress={() => setMomentos(toggle(momentos, m))}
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

      </ScrollView>
      )}

      <View style={styles.footer}>
        {step < STEPS ? (
          <Button title={tr("common.continuar")} onPress={goNext} disabled={!canContinue} />
        ) : (
          <Button
            title={plan === "pro" ? tr("modales.planPro") : tr("onboarding.resultados.empezar")}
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

const MULTI_STEPS = [1, 2, 4];

function toggle<T>(arr: T[], v: T): T[] {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
}

function obstaculosDe(cats: Categoria[]): Obstaculo[] {
  return Array.from(new Set(cats.flatMap((c) => OBSTACULOS_POR_CATEGORIA[c])));
}

const SOFT = Easing.out(Easing.cubic);

function OptionCard({
  label,
  selected,
  onPress,
  styles,
  multi,
  index = 0,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  styles: ReturnType<typeof makeStyles>;
  multi?: boolean;
  index?: number;
}) {
  const press = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  return (
    <Animated.View entering={FadeInDown.duration(380).delay(Math.min(index, 8) * 45).easing(SOFT)} style={anim}>
      <Pressable
        onPressIn={() => (press.value = withTiming(0.975, { duration: 110, easing: SOFT }))}
        onPressOut={() => (press.value = withTiming(1, { duration: 220, easing: SOFT }))}
        onPress={() => {
          playTap();
          onPress();
        }}
        style={[styles.option, selected && styles.optionOn]}
        accessibilityRole={multi ? "checkbox" : "button"}
        accessibilityState={{ selected, checked: multi ? selected : undefined }}
      >
        <View style={styles.optionRow}>
          <Text style={[styles.optionText, styles.optionLabel, selected && styles.optionTextOn]}>{label}</Text>
          {multi ? (
            <View style={[styles.box, selected && styles.boxOn]}>{selected ? <Check size={15} color="#fff" strokeWidth={3.2} /> : null}</View>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

function PlanStep({
  plan,
  setPlan,
  styles,
}: {
  plan: "pro" | "gratis" | null;
  setPlan: (p: "pro" | "gratis") => void;
  styles: ReturnType<typeof makeStyles>;
}) {
  const { t: tr } = useTranslation();
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(withTiming(1.07, { duration: 1100, easing: Easing.inOut(Easing.sin) }), withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.sin) })),
      -1,
    );
  }, [pulse]);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const pro = plan === "pro";
  const gratis = plan === "gratis";
  // Lo mismo que dice la hoja de planes (ProUpgrade): mismas claves, mismo orden.
  // Pro solo levanta topes de uso; la IA de Pro no es ilimitada (100 por día).
  const proLines = [
    tr("pro.planes.p.rutinas"),
    tr("pro.planes.p.habitos"),
    tr("pro.planes.p.eventos"),
    tr("pro.pro.iaPorDia", { proAiDaily: PRO_AI_DAILY }),
  ];
  const freeLines = [
    tr("pro.planes.f.rutinas", { n: FREE_KIND_LIMITS.routine }),
    tr("pro.planes.f.habitos", { n: FREE_KIND_LIMITS.habit }),
    tr("pro.planes.f.eventos", { n: FREE_KIND_LIMITS.event }),
    tr("pro.free.iaPorDia", { aiPerMonth: FREE_LIMITS.aiPerMonth }),
  ];
  return (
    <View style={styles.planWrap}>
      {/* Las dos tarjetas miden lo mismo (flex: 1): se ve el plan básico completo. */}
      <Animated.View entering={FadeInDown.duration(480).delay(60).easing(SOFT)} style={styles.planFlex}>
        <Pressable onPress={() => { playTap(); setPlan("pro"); }} style={[styles.planCard, styles.proCard, pro && styles.proCardOn]} accessibilityRole="button" accessibilityState={{ selected: pro }}>
          <Animated.View style={[styles.proBadge, styles.proBadgeFloat, pulseStyle]}>
            <Sparkles size={12} color="#2B1D2E" />
            <Text style={styles.proBadgeTxt} numberOfLines={1}>{tr("onboarding.proRecomendado")}</Text>
          </Animated.View>
          <View style={styles.planHead}>
            <View style={styles.planTitleRow}>
              <Text style={styles.proName} numberOfLines={1}>Recallyah Pro</Text>
            </View>
            <View style={[styles.radio, { borderColor: "#FFD166" }, pro && { backgroundColor: "#FFD166" }]}>{pro ? <Check size={14} color="#2B1D2E" strokeWidth={3.5} /> : null}</View>
          </View>
          <View style={styles.planLines}>
            {proLines.map((b, i) => (
              <Animated.View key={b} entering={FadeInDown.duration(360).delay(240 + i * 80).easing(SOFT)} style={styles.proRow}>
                <View style={styles.proCheck}>
                  <Check size={11} color="#2B1D2E" strokeWidth={3.5} />
                </View>
                <Text style={styles.proLine}>{b}</Text>
              </Animated.View>
            ))}
          </View>
        </Pressable>
      </Animated.View>
      <Animated.View entering={FadeInDown.duration(480).delay(180).easing(SOFT)} style={styles.planFlex}>
        <Pressable onPress={() => { playTap(); setPlan("gratis"); }} style={[styles.planCard, styles.freeCard, gratis && styles.freeCardOn]} accessibilityRole="button" accessibilityState={{ selected: gratis }}>
          <View style={styles.planHead}>
            <Text style={styles.freeName}>{tr("pro.planes.gratis")}</Text>
            <View style={[styles.radio, styles.radioFree, gratis && styles.radioFreeOn]}>{gratis ? <Check size={14} color="#fff" strokeWidth={3.5} /> : null}</View>
          </View>
          <View style={styles.planLines}>
            {freeLines.map((b) => (
              <View key={b} style={styles.proRow}>
                <View style={styles.freeCheck}>
                  <Check size={11} color="#fff" strokeWidth={3.5} />
                </View>
                <Text style={styles.freeLine}>{b}</Text>
              </View>
            ))}
          </View>
        </Pressable>
      </Animated.View>
    </View>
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
    optionRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    optionLabel: { flex: 1 },
    box: { width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: t.colors.border, alignItems: "center", justifyContent: "center" },
    boxOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
    planOuter: { flex: 1, paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.md },
    planWrap: { flex: 1, gap: 12 },
    planFlex: { flex: 1 },
    planCard: { flex: 1, borderRadius: 20, borderWidth: 2, padding: 16, justifyContent: "space-between", overflow: "hidden" },
    planHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    planTitleRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
    planLines: { gap: 7 },
    radio: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: "center", justifyContent: "center" },
    radioFree: { borderColor: t.colors.border },
    radioFreeOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
    proCard: {
      overflow: "visible",
      backgroundColor: "#1E1530",
      borderColor: "rgba(255,209,102,0.45)",
      borderBottomWidth: 5,
      borderBottomColor: "#B8872A",
    },
    proCardOn: { borderColor: "#FFD166", borderBottomColor: "#FFD166" },
    freeCard: {
      backgroundColor: t.colors.surface,
      borderColor: t.colors.border,
      borderBottomWidth: 5,
      borderBottomColor: t.colors.cardLip,
    },
    freeCardOn: { borderColor: t.colors.accent, borderBottomColor: t.colors.accentDeep, backgroundColor: t.colors.accentSoft },
    proBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#FFD166", borderRadius: 999, paddingVertical: 3, paddingHorizontal: 8, flexShrink: 0 },
    proBadgeFloat: { position: "absolute", top: -13, left: 16, zIndex: 2 },
    proBadgeTxt: { fontFamily: brandFonts.h800, fontSize: 10, letterSpacing: 0.5, color: "#2B1D2E", textTransform: "uppercase" },
    proName: { fontFamily: brandFonts.h800, fontSize: 22, flexShrink: 1, color: "#fff", letterSpacing: -0.4 },
    freeName: { fontFamily: brandFonts.h800, fontSize: 22, color: t.colors.text, letterSpacing: -0.4 },
    proRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    proCheck: { width: 19, height: 19, borderRadius: 10, backgroundColor: "#FFD166", alignItems: "center", justifyContent: "center" },
    freeCheck: { width: 19, height: 19, borderRadius: 10, backgroundColor: t.colors.textFaint, alignItems: "center", justifyContent: "center" },
    proLine: { flex: 1, fontFamily: brandFonts.body600, fontSize: 14.5, color: "#fff" },
    freeLine: { flex: 1, fontFamily: brandFonts.body600, fontSize: 14.5, color: t.colors.textSoft },
    welcome: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: t.spacing.xl, gap: 14 },
    welcomeLogo: { width: 112, height: 112, borderRadius: 28, marginBottom: 14 },
    welcomeTitle: { fontSize: 30, fontFamily: brandFonts.h800, color: t.colors.text, textAlign: "center", letterSpacing: -0.5 },
    welcomeSub: { fontSize: t.fontSize.body + 1, fontFamily: brandFonts.body, color: t.colors.textSoft, textAlign: "center", lineHeight: 24 },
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
