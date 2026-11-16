import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { AppState } from "react-native";
import { useTranslation } from "react-i18next";
import {
  AlarmClock,
  Archive,
  Bell,
  Check,
  ChevronRight,
  FileText,
  KeyRound,
  Languages,
  LayoutGrid,
  Lock,
  LogOut,
  MailWarning,
  Moon,
  Pencil,
  Shield,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  X,
} from "lucide-react-native";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brand, ACCENTS } from "../../src/theme/theme";
import { brandFonts } from "../../src/theme/fonts";
import { useThemeMode, type ThemeMode } from "../../src/theme/ThemeMode";
import { useLanguage } from "../../src/i18n/LanguageProvider";
import { LANGUAGE_LABELS } from "../../src/i18n/config";
import { LanguageSheet } from "../../src/features/config/LanguageSheet";
import { dialogConfirm, dialogError, dialogExito } from "../../src/shell/dialog";
import { useAuth } from "../../src/auth/AuthContext";
import { api } from "../../src/lib/api";
import { queryClient } from "../../src/lib/query";
import { isSoundMuted, setSoundMuted, tic } from "../../src/lib/sound";
import { TAB_BAR_CLEARANCE } from "../../src/shell/AppTabBar";
import { ChangePasswordSheet } from "../../src/auth/ChangePasswordSheet";
import { useArchivedCount } from "../../src/features/config/ArchivedItems";
import { useFrozenCount } from "../../src/features/config/useSnapshotItems";
import { FREE_LIMITS, MAX_TAGS_PRO, PRO_AI_DAILY, showPro } from "../../src/features/config/pro";
import { useExactAlarm } from "../../src/features/reminders/useExactAlarm";
import { showWidgetTutorial } from "../../src/features/widgets/tutorialStore";
import { HabitWidgetPickerSheet } from "../../src/features/widgets/HabitWidgetPickerSheet";
import { WIDGETS_ENABLED } from "../../src/widgets/enabled";
import { hasOwnEvents } from "../../src/widgets/ownEvents";
import { useQuery } from "@tanstack/react-query";
import { SNAPSHOT_KEY, fetchSnapshot } from "../../src/features/habits/api";
import { openExactAlarmSettings } from "../../modules/exact-alarm";
import { useAiConsent } from "../../src/features/assistant/consent";
import { GoalProgressBar } from "../../src/features/onboarding/GoalProgressBar";
import { insigniaLocalizada, metaLocalizada } from "../../src/features/onboarding/labels";
import { MyAvatar, MySummary } from "../../src/features/friends/MySummary";
import { goalProgress } from "../../src/features/onboarding/progress";
import {
  enablePush,
  hasPushToken,
  unregisterPushToken,
} from "../../src/features/notifications/pushToken";

const MODES: { id: ThemeMode; Icon: typeof Sun }[] = [
  { id: "light", Icon: Sun },
  { id: "dark", Icon: Moon },
  { id: "system", Icon: Smartphone },
];


export default function AjustesScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const archivedCount = useArchivedCount();
  const frozenCount = useFrozenCount();
  const { user, signOut, setUser } = useAuth();
  const { mode, setMode, accentId, setAccent } = useThemeMode();
  const { language } = useLanguage();
  const [langSheet, setLangSheet] = useState(false);
  const [habitWidgetSheet, setHabitWidgetSheet] = useState(false);
  const { data: widgetSnap } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const ownEvents = hasOwnEvents(widgetSnap);

  const [soundOn, setSoundOn] = useState(!isSoundMuted());
  // Se reconsulta al volver a la app: el permiso se concede en Ajustes del SISTEMA,
  // así que cuando cambia, Recallyah está en segundo plano.
  const exactAlarm = useExactAlarm();
  const [revoking, setRevoking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  // Mientras el correo no esté verificado, se vuelve a consultar al volver a la
  // pantalla y a la app (la verificación se hace en el correo, afuera de la app):
  // así el aviso desaparece apenas se completa.
  const unverified = !!user && !user.emailVerified;
  useFocusEffect(
    useCallback(() => {
      if (!unverified) return;
      const check = () => {
        api
          .me()
          .then((me) => {
            if (me?.emailVerified) setUser(me);
          })
          .catch(() => undefined);
      };
      check();
      const id = setInterval(check, 5000);
      const sub = AppState.addEventListener("change", (s) => {
        if (s === "active") check();
      });
      return () => {
        clearInterval(id);
        sub.remove();
      };
    }, [unverified, setUser]),
  );
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [pwSheet, setPwSheet] = useState(false);
  // La activación vive en la hoja Pro (ProUpgrade), montada en el layout raíz:
  // desde acá solo la abrimos. Un único lugar donde enchufar el pago cuando haya.

  // Avisos del gecko (push del servidor). El switch refleja si ESTE dispositivo
  // tiene un token registrado en el backend — que es lo único que decide si los
  // push llegan o no.
  const [pushOn, setPushOn] = useState(false);
  const [savingPush, setSavingPush] = useState(false);

  useEffect(() => {
    void hasPushToken().then(setPushOn);
  }, []);

  const togglePush = async () => {
    if (savingPush) return;
    setSavingPush(true);
    if (pushOn) {
      await unregisterPushToken();
      setPushOn(false);
    } else {
      const ok = await enablePush();
      setPushOn(ok);
      // Denegado desde el sistema: la app no puede volver a preguntar, así que la
      // única salida honesta es mandarlo a Ajustes del SO.
      if (!ok) {
        const irASistema = await dialogConfirm({
          title: tr("ajustes.dialogos.activarNotifTitulo"),
          message: tr("ajustes.dialogos.activarNotifMensaje"),
          confirmText: tr("ajustes.dialogos.irAAjustes"),
          cancelText: tr("ajustes.dialogos.ahoraNo"),
        });
        if (irASistema) void Linking.openSettings();
      }
    }
    setSavingPush(false);
  };

  // Consentimiento del asistente de IA. Vive en el servidor (`aiConsent`), no acá:
  // el switch solo lo refleja.
  const { granted: aiConsent, setConsent } = useAiConsent();
  const [savingConsent, setSavingConsent] = useState(false);

  const toggleAiConsent = async () => {
    if (savingConsent) return;
    setSavingConsent(true);
    const ok = await setConsent(!aiConsent);
    setSavingConsent(false);
    // Si el servidor no confirmó, el switch NO se mueve: mostrar "apagado" cuando
    // el backend sigue teniendo el consentimiento activo sería mentir sobre lo que
    // se está enviando.
    if (!ok) void dialogError(tr("common.ups"), tr("ajustes.dialogos.upsGenerico"));
  };

  const startEditName = () => {
    setNameDraft(user?.name ?? "");
    setEditingName(true);
  };

  const saveName = () => {
    if (savingName) return;
    const next = nameDraft.trim();
    if (next === (user?.name?.trim() ?? "")) {
      setEditingName(false); // sin cambios
      return;
    }
    setSavingName(true);
    api
      .updateProfile({ name: next })
      .then((updated) => {
        setUser(updated);
        setEditingName(false);
      })
      .catch(() => dialogError(tr("common.ups"), tr("ajustes.dialogos.upsNombre")))
      .finally(() => setSavingName(false));
  };

  const resendVerification = () => {
    if (resending || resent) return;
    setResending(true);
    api
      .resendVerification()
      .then(() => setResent(true))
      .catch(() => dialogError(tr("common.ups"), tr("ajustes.dialogos.upsCorreo")))
      .finally(() => setResending(false));
  };

  const displayName = user?.name?.trim() || tr("ajustes.cuentaPorDefecto");
  const onboarding = user?.onboardingProfile;
  const insigniaLabel = onboarding
    ? insigniaLocalizada(onboarding.categoria, onboarding.momentoDia, onboarding.insignia, tr)
    : undefined;
  const metaLabel = onboarding
    ? metaLocalizada(onboarding.categoria, onboarding.metaTresMeses, tr)
    : "";
  const metaProgress = onboarding ? goalProgress(onboarding) : null;
  const initial = (user?.name?.trim() || user?.email || "?").charAt(0).toUpperCase();

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundMuted(!next);
  };

  const confirmSignOut = async () => {
    const ok = await dialogConfirm({
      title: tr("ajustes.cuenta.cerrarSesion"),
      message: tr("ajustes.dialogos.cerrarSesionMensaje"),
      confirmText: tr("ajustes.cuenta.cerrarSesion"),
    });
    if (ok) void signOut();
  };

  const closeOtherSessions = () => {
    if (revoking) return;
    setRevoking(true);
    api
      .logoutOtherSessions()
      .then(() => dialogExito(tr("common.listo"), tr("ajustes.dialogos.otrasSesionesOk")))
      .catch(() => dialogError(tr("common.ups"), tr("ajustes.dialogos.otrasSesionesError")))
      .finally(() => setRevoking(false));
  };

  const runDelete = () => {
    if (deleting) return;
    setDeleting(true);
    api
      .deleteAccount()
      .then(() => {
        queryClient.clear();
        setUser(null); // dispara el redirect a /login
      })
      .catch(() => {
        void dialogError(tr("common.ups"), tr("ajustes.dialogos.eliminarCuentaError"));
        setDeleting(false);
      });
  };

  const confirmDelete = async () => {
    const ok = await dialogConfirm({
      title: tr("ajustes.cuenta.eliminarCuenta"),
      message: tr("ajustes.dialogos.eliminarCuentaMensaje"),
      tone: "danger",
      confirmText: tr("ajustes.dialogos.eliminarCuentaConfirmar"),
    });
    if (ok) runDelete();
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>{tr("ajustes.titulo")}</Text>
        <Text style={styles.sub}>{tr("ajustes.subtitulo")}</Text>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.list, { paddingBottom: TAB_BAR_CLEARANCE + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Perfil */}
        <View style={styles.profile}>
          {/* Foto de perfil = su personaje (se elige en Racha → Amigos). */}
          <MyAvatar size={64} />
          <View style={{ flex: 1, minWidth: 0 }}>
            {editingName ? (
              <View style={styles.nameEditRow}>
                <TextInput
                  style={styles.nameInput}
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder={tr("ajustes.nombrePlaceholder")}
                  placeholderTextColor={t.colors.textFaint}
                  autoFocus
                  maxLength={80}
                  autoCapitalize="words"
                  returnKeyType="done"
                  onSubmitEditing={saveName}
                  editable={!savingName}
                />
                <Pressable onPress={saveName} disabled={savingName} hitSlop={8} style={styles.nameIconBtn}>
                  {savingName ? (
                    <ActivityIndicator size="small" color={t.colors.accent} />
                  ) : (
                    <Check size={20} color={t.colors.accent} />
                  )}
                </Pressable>
                <Pressable
                  onPress={() => setEditingName(false)}
                  disabled={savingName}
                  hitSlop={8}
                  style={styles.nameIconBtn}
                >
                  <X size={20} color={t.colors.textFaint} />
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={startEditName}
                style={styles.nameRow}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel={tr("ajustes.editarNombreA11y")}
              >
                <Text style={styles.profileName} numberOfLines={1}>
                  {displayName}
                </Text>
                <Pencil size={15} color={t.colors.textFaint} />
              </Pressable>
            )}
            <Text style={styles.profileMail} numberOfLines={1}>
              {user?.email ?? "—"}
            </Text>
            {insigniaLabel ? (
              <Text style={styles.profileBadge} numberOfLines={1}>
                {insigniaLabel}
              </Text>
            ) : null}
            {metaLabel ? (
              <Text style={styles.profileGoal} numberOfLines={2}>
                {tr("ajustes.haciaMeta", { meta: metaLabel })}
              </Text>
            ) : null}
            {metaProgress ? (
              <View style={styles.goalTrack}>
                <GoalProgressBar ratio={metaProgress.ratio} arrived={metaProgress.arrived} />
                <Text style={styles.goalDays}>
                  {tr("ajustes.diasAMeta", {
                    days: metaProgress.daysDone,
                    total: metaProgress.daysTotal,
                  })}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Su resumen: racha, XP, liga, personajes y amigos (Oscar, 16 oct). */}
        <MySummary />

        {/* Verificación de correo: solo si la cuenta no está verificada. */}
        {user && !user.emailVerified && (
          <View style={styles.verifyBanner}>
            <View style={styles.verifyLead}>
              <MailWarning size={19} color={brand.doradoDeep} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.verifyTitle}>{tr("ajustes.verificarCorreo.titulo")}</Text>
                <Text style={styles.verifyBody}>
                  {resent
                    ? tr("ajustes.verificarCorreo.reenviado")
                    : tr("ajustes.verificarCorreo.pendiente")}
                </Text>
              </View>
            </View>
            {!resent && (
              <Pressable
                onPress={resendVerification}
                disabled={resending}
                style={({ pressed }) => [
                  styles.verifyBtn,
                  pressed && !resending && styles.verifyBtnPressed,
                  resending && { opacity: 0.7 },
                ]}
                accessibilityRole="button"
              >
                {resending ? (
                  <ActivityIndicator color={t.colors.onAccent} />
                ) : (
                  <Text style={styles.verifyBtnText}>{tr("ajustes.verificarCorreo.reenviar")}</Text>
                )}
              </Pressable>
            )}
          </View>
        )}

        {/* Plan */}
        <Text style={styles.section}>{tr("ajustes.plan.titulo")}</Text>
        {user?.isPro ? (
          <View style={styles.proCard}>
            <View style={styles.proHead}>
              <Sparkles size={18} color={t.colors.accent} />
              <Text style={styles.proTitle}>{tr("ajustes.plan.pro")}</Text>
              <View style={styles.proBadge}>
                <Text style={styles.proBadgeText}>{tr("ajustes.plan.activo")}</Text>
              </View>
            </View>
            <Text style={styles.proText}>
              {tr("ajustes.plan.textoPro", { tags: MAX_TAGS_PRO, ai: PRO_AI_DAILY })}
            </Text>
          </View>
        ) : (
          <View style={styles.proCard}>
            <View style={styles.proHead}>
              <Sparkles size={18} color={t.colors.accent} />
              <Text style={styles.proTitle}>{tr("ajustes.plan.mejorar")}</Text>
            </View>
            <Text style={styles.proText}>
              {tr("ajustes.plan.textoFree", {
                events: FREE_LIMITS.events,
                tags: FREE_LIMITS.tags,
                ai: FREE_LIMITS.aiPerMonth,
                tagsPro: MAX_TAGS_PRO,
                aiPro: PRO_AI_DAILY,
              })}
            </Text>
            {/* Abre la MISMA hoja que el botón flotante (comparación + activar):
                una sola fuente de verdad para el copy y para el flujo de pago. */}
            <Pressable
              onPress={() => showPro(null)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.proBtn, pressed && styles.proBtnPressed]}
            >
              <Text style={styles.proBtnText}>{tr("ajustes.plan.verPro")}</Text>
            </Pressable>
          </View>
        )}

        {/* (Nov 2026) La mensualidad del gimnasio se desactivó: Recallyah no lleva cobros del gym,
            así que Ajustes ya no muestra "pagado hasta". */}

        {/* Eventos archivados: la "papelera" blanda. Archivar libera cupo del
            plan; desde su pantalla se restauran (vuelve a ocupar cupo) o se
            borran. Acá solo la puerta de entrada: la lista puede ser larga. */}
        <Text style={styles.section}>{tr("ajustes.eventos.titulo")}</Text>
        <Pressable
          style={styles.navRow}
          onPress={() => router.push("/archivados")}
          accessibilityRole="button"
        >
          <Archive size={18} color={t.colors.textSoft} />
          <View style={{ flex: 1 }}>
            <Text style={styles.navTitle}>{tr("ajustes.eventos.archivados")}</Text>
            <Text style={styles.navSub}>
              {archivedCount === 0
                ? tr("ajustes.eventos.ninguno")
                : tr("ajustes.eventos.guardados", { count: archivedCount })}
            </Text>
          </View>
          {archivedCount > 0 ? (
            <View style={styles.navBadge}>
              <Text style={styles.navBadgeText}>{archivedCount}</Text>
            </View>
          ) : null}
          <ChevronRight size={18} color={t.colors.textFaint} />
        </Pressable>

        {/* Tema */}
        <Text style={styles.section}>{tr("ajustes.tema.titulo")}</Text>
        <View style={styles.seg}>
          {MODES.map(({ id, Icon }) => {
            const on = mode === id;
            return (
              <Pressable
                key={id}
                style={[styles.segBtn, on && styles.segBtnOn]}
                onPress={() => setMode(id)}
              >
                <Icon size={17} color={on ? t.colors.onAccent : t.colors.textSoft} />
                <Text style={[styles.segText, on && styles.segTextOn]}>{tr(`ajustes.tema.${id}`)}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Color (acento): deriva todo el look sticker de la app. */}
        <Text style={styles.section}>{tr("ajustes.color.titulo")}</Text>
        <View style={styles.swatchRow}>
          {ACCENTS.map((a) => {
            const on = accentId === a.id;
            return (
              <Pressable
                key={a.id}
                onPress={() => setAccent(a.id)}
                accessibilityRole="button"
                accessibilityLabel={a.name}
                accessibilityState={{ selected: on }}
                hitSlop={4}
                style={[styles.swatchWrap, on && styles.swatchWrapOn]}
              >
                <View style={[styles.swatch, { backgroundColor: a.value }]} />
              </Pressable>
            );
          })}
        </View>

        {/* Idioma: mismo patrón que "Eventos archivados" (fila que abre una
            hoja aparte) en vez de los chips sueltos en la lista. Sigue al del
            sistema por defecto (ver LanguageProvider); la hoja lo fija a mano
            o vuelve a "usar el del dispositivo". */}
        <Text style={styles.section}>{tr("ajustes.idioma.titulo")}</Text>
        <Pressable
          style={styles.navRow}
          onPress={() => setLangSheet(true)}
          accessibilityRole="button"
        >
          <Languages size={18} color={t.colors.textSoft} />
          <View style={{ flex: 1 }}>
            <Text style={styles.navTitle}>{tr("ajustes.idioma.cambiar")}</Text>
            <Text style={styles.navSub}>{LANGUAGE_LABELS[language]}</Text>
          </View>
          <ChevronRight size={18} color={t.colors.textFaint} />
        </Pressable>

        {/* Widgets: DESACTIVADOS desde 2026-08-09 (ver
            src/widgets/enabled.ts + WIDGETS-HANDOFF.md) — toda esta sección
            queda oculta para no ofrecer una fila que no lleva a nada
            funcional. El tutorial de "cómo agregarlo" es solo iOS (única
            plataforma donde se armó ese flujo); la elección de qué hábito
            mostrar en el widget "Mapa del hábito" aplica a los dos sistemas
            por igual — misma selección, sin comportamiento distinto por
            plataforma (ver HabitWidgetPickerSheet). */}
        {WIDGETS_ENABLED && (
          <>
            <Text style={styles.section}>{tr("widgets.ajustes.titulo")}</Text>
            {/* Los widgets son de los eventos PROPIOS: las rutinas del gimnasio no salen ahí. Sin
                ningún evento propio, en vez de las opciones se explica cuándo aparecen. */}
            {!ownEvents ? (
              <View style={styles.navRow}>
                <LayoutGrid size={18} color={t.colors.textSoft} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.navTitle}>{tr("widgets.ajustes.sinEventosTitulo")}</Text>
                  <Text style={styles.navSub}>{tr("widgets.ajustes.sinEventos")}</Text>
                </View>
              </View>
            ) : (
            <View style={{ gap: t.spacing.sm }}>
              {Platform.OS === "ios" && (
                <Pressable
                  style={styles.navRow}
                  onPress={() => showWidgetTutorial()}
                  accessibilityRole="button"
                >
                  <LayoutGrid size={18} color={t.colors.textSoft} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.navTitle}>{tr("widgets.ajustes.fila")}</Text>
                    <Text style={styles.navSub}>{tr("widgets.ajustes.hint")}</Text>
                  </View>
                  <ChevronRight size={18} color={t.colors.textFaint} />
                </Pressable>
              )}
              <Pressable
                style={styles.navRow}
                onPress={() => setHabitWidgetSheet(true)}
                accessibilityRole="button"
              >
                <LayoutGrid size={18} color={t.colors.textSoft} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.navTitle}>{tr("widgets.ajustes.mapaHabito.fila")}</Text>
                  <Text style={styles.navSub}>{tr("widgets.ajustes.mapaHabito.hint")}</Text>
                </View>
                <ChevronRight size={18} color={t.colors.textFaint} />
              </Pressable>
            </View>
            )}
            <Text style={styles.widgetNote}>{tr("widgets.ajustes.soloPropios")}</Text>
          </>
        )}

        {/* Preferencias */}
        <Text style={styles.section}>{tr("ajustes.preferencias.titulo")}</Text>
        <View style={styles.card}>
          <View style={styles.actionRow}>
            <View style={styles.rowLead}>
              <Volume2 size={19} color={t.colors.textSoft} />
              <Text style={styles.rowLabel}>{tr("ajustes.preferencias.sonido")}</Text>
            </View>
            <Pressable
              style={[styles.switch, soundOn && styles.switchOn]}
                onPressIn={tic}
              onPress={toggleSound}
              accessibilityRole="switch"
              accessibilityState={{ checked: soundOn }}
            >
              <View style={[styles.knob, soundOn && styles.knobOn]} />
            </Pressable>
          </View>

          <View style={styles.divider} />

          <View style={styles.actionRow}>
            <View style={styles.rowLead}>
              <Bell size={19} color={t.colors.textSoft} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{tr("ajustes.preferencias.avisos.titulo")}</Text>
                <Text style={styles.rowHint}>{tr("ajustes.preferencias.avisos.hint")}</Text>
              </View>
            </View>
            {savingPush ? (
              <ActivityIndicator color={t.colors.textFaint} />
            ) : (
              <Pressable
                style={[styles.switch, pushOn && styles.switchOn]}
                onPressIn={tic}
                onPress={togglePush}
                accessibilityRole="switch"
                accessibilityLabel={tr("ajustes.preferencias.avisos.titulo")}
                accessibilityState={{ checked: pushOn }}
              >
                <View style={[styles.knob, pushOn && styles.knobOn]} />
              </Pressable>
            )}
          </View>

          {/* Alarma exacta: SOLO si el sistema lo soporta y NO está concedido. Ya
              concedido, esta fila sería ruido — no hay nada que hacer.

              Sin esta fila, quien tocó "Ahora no" en la hoja no tendría forma de
              volver atrás desde la app: nunca más se le vuelve a preguntar, y sus
              recordatorios llegarían tarde para siempre sin que entienda por qué. */}
          {exactAlarm.supported && !exactAlarm.granted && (
            <Pressable
              style={styles.actionRow}
              onPress={() => void openExactAlarmSettings()}
              accessibilityRole="button"
            >
              <View style={styles.rowLead}>
                <AlarmClock size={19} color={t.colors.streak} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowLabel}>{tr("ajustes.preferencias.alarmaExacta.titulo")}</Text>
                  <Text style={styles.rowHint}>{tr("ajustes.preferencias.alarmaExacta.hint")}</Text>
                </View>
              </View>
              <ChevronRight size={18} color={t.colors.textFaint} />
            </Pressable>
          )}

        </View>

        {/* Congelados por el plan: solo aparece si hay algo que resolver. Es la
            única vía para rearmar la selección después del downgrade. */}
        {frozenCount > 0 ? (
          <>
            <Text style={styles.section}>{tr("ajustes.congelados.titulo")}</Text>
            <View style={styles.card}>
              <Pressable
                style={styles.actionRow}
                onPress={() => router.push("/seleccionar-activos")}
              >
                <View style={styles.rowLead}>
                  <Lock size={19} color={t.colors.streak} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowLabel}>
                      {tr("ajustes.congelados.elemento", { count: frozenCount })}
                    </Text>
                    <Text style={styles.rowHint}>
                      {tr("ajustes.congelados.hint", { limit: FREE_LIMITS.events })}
                    </Text>
                  </View>
                </View>
                <ChevronRight size={18} color={t.colors.textFaint} />
              </Pressable>
            </View>
          </>
        ) : null}

        {/* Privacidad — el consentimiento de IA es revocable (Apple 5.1.2(i)) y
            este switch es la única vía para apagarlo. */}
        <Text style={styles.section}>{tr("ajustes.privacidad.titulo")}</Text>
        <View style={styles.card}>
          <View style={styles.actionRow}>
            <View style={styles.rowLead}>
              <Sparkles size={19} color={t.colors.textSoft} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{tr("ajustes.privacidad.asistente.titulo")}</Text>
                <Text style={styles.rowHint}>{tr("ajustes.privacidad.asistente.hint")}</Text>
              </View>
            </View>
            {savingConsent ? (
              <ActivityIndicator color={t.colors.textFaint} />
            ) : (
              <Pressable
                style={[styles.switch, aiConsent && styles.switchOn]}
                onPressIn={tic}
                onPress={toggleAiConsent}
                accessibilityRole="switch"
                accessibilityLabel={tr("ajustes.privacidad.asistente.titulo")}
                accessibilityState={{ checked: aiConsent }}
              >
                <View style={[styles.knob, aiConsent && styles.knobOn]} />
              </Pressable>
            )}
          </View>
        </View>

        {/* Cuenta */}
        <Text style={styles.section}>{tr("ajustes.cuenta.titulo")}</Text>
        <View style={styles.card}>
          <Pressable style={styles.actionRow} onPress={() => setPwSheet(true)}>
            <View style={styles.rowLead}>
              <KeyRound size={19} color={t.colors.textSoft} />
              <Text style={styles.rowLabel}>{tr("ajustes.cuenta.cambiarContrasena")}</Text>
            </View>
            <ChevronRight size={18} color={t.colors.textFaint} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.actionRow} onPress={confirmSignOut}>
            <View style={styles.rowLead}>
              <LogOut size={19} color={t.colors.textSoft} />
              <Text style={styles.rowLabel}>{tr("ajustes.cuenta.cerrarSesion")}</Text>
            </View>
            <ChevronRight size={18} color={t.colors.textFaint} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.actionRow} onPress={closeOtherSessions} disabled={revoking}>
            <View style={styles.rowLead}>
              <Smartphone size={19} color={t.colors.textSoft} />
              <Text style={styles.rowLabel}>{tr("ajustes.cuenta.cerrarOtrasSesiones")}</Text>
            </View>
            {revoking ? (
              <ActivityIndicator color={t.colors.textFaint} />
            ) : (
              <ChevronRight size={18} color={t.colors.textFaint} />
            )}
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.actionRow} onPress={confirmDelete} disabled={deleting}>
            <View style={styles.rowLead}>
              <Trash2 size={19} color={t.colors.dangerText} />
              <Text style={[styles.rowLabel, { color: t.colors.dangerText }]}>
                {tr("ajustes.cuenta.eliminarCuenta")}
              </Text>
            </View>
            {deleting ? (
              <ActivityIndicator color={t.colors.dangerText} />
            ) : (
              <ChevronRight size={18} color={t.colors.dangerText} />
            )}
          </Pressable>
        </View>

        {/* Legal */}
        <Text style={styles.section}>{tr("ajustes.legal.titulo")}</Text>
        <View style={styles.card}>
          <Pressable style={styles.actionRow} onPress={() => router.push("/legal/privacidad")}>
            <View style={styles.rowLead}>
              <Shield size={19} color={t.colors.textSoft} />
              <Text style={styles.rowLabel}>{tr("ajustes.legal.privacidad")}</Text>
            </View>
            <ChevronRight size={18} color={t.colors.textFaint} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.actionRow} onPress={() => router.push("/legal/terminos")}>
            <View style={styles.rowLead}>
              <FileText size={19} color={t.colors.textSoft} />
              <Text style={styles.rowLabel}>{tr("ajustes.legal.terminos")}</Text>
            </View>
            <ChevronRight size={18} color={t.colors.textFaint} />
          </Pressable>
        </View>

        <Text style={styles.version}>Recallyah · Fase 5</Text>
      </ScrollView>

      <ChangePasswordSheet
        visible={pwSheet}
        onClose={() => setPwSheet(false)}
        onDone={() => {
          setPwSheet(false);
          void dialogExito(tr("common.listo"), tr("ajustes.dialogos.contrasenaActualizada"));
        }}
      />
      <LanguageSheet visible={langSheet} onClose={() => setLangSheet(false)} />
      <HabitWidgetPickerSheet visible={habitWidgetSheet} onClose={() => setHabitWidgetSheet(false)} />
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    flex: { flex: 1 },
    header: { paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.xl, paddingBottom: t.spacing.sm },
    title: {
      fontSize: t.fontSize.title,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      letterSpacing: t.letterSpacing.tight,
    },
    sub: { fontSize: t.fontSize.body, fontFamily: brandFonts.body, color: t.colors.textSoft, marginTop: 2 },
    list: { paddingHorizontal: t.spacing.lg, paddingTop: 4 },

    profile: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.md,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.lg,
      padding: t.spacing.lg,
      marginBottom: t.spacing.sm,
      ...t.shadow.card,
    },
    avatar: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: t.colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { fontSize: 24, fontFamily: brandFonts.h800, color: t.colors.onAccent },
    profileName: { fontSize: t.fontSize.card, fontFamily: brandFonts.h800, color: t.colors.text, flexShrink: 1 },
    profileMail: { fontSize: t.fontSize.meta, fontFamily: brandFonts.body600, color: t.colors.textSoft, marginTop: 2 },
    profileBadge: {
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.h700,
      color: t.colors.accentText,
      marginTop: 6,
    },
    profileGoal: {
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      marginTop: 2,
      lineHeight: 17,
    },
    goalTrack: { marginTop: 10, gap: 6, maxWidth: 280 },
    goalDays: {
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.body600,
      color: t.colors.textSoft,
    },
    nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    nameEditRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    nameInput: {
      flex: 1,
      minWidth: 0,
      fontSize: t.fontSize.card,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      paddingVertical: 2,
      paddingHorizontal: 0,
      borderBottomWidth: 2,
      borderBottomColor: t.colors.accent,
    },
    nameIconBtn: { padding: 4 },

    // Aviso de verificación de correo (labio dorado = atención, no error).
    verifyBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.md,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: brand.doradoDeep,
      borderRadius: t.radius.md,
      padding: t.spacing.lg,
      marginBottom: t.spacing.sm,
    },
    verifyLead: { flexDirection: "row", alignItems: "flex-start", gap: t.spacing.md, flex: 1, minWidth: 0 },
    verifyTitle: { fontSize: t.fontSize.card, fontFamily: brandFonts.h700, color: t.colors.text },
    verifyBody: { fontSize: t.fontSize.meta, fontFamily: brandFonts.body, color: t.colors.textSoft, marginTop: 2 },
    verifyBtn: {
      backgroundColor: t.colors.accent,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.accentDeep,
      borderRadius: t.radius.sm,
      paddingHorizontal: 14,
      paddingVertical: 9,
      minWidth: 88,
      alignItems: "center",
      justifyContent: "center",
    },
    verifyBtnPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 1 },
    verifyBtnText: { fontSize: 14, fontFamily: brandFonts.h700, color: t.colors.onAccent },

    // Fila que lleva a otra pantalla (hoy: eventos archivados).
    navRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      paddingVertical: 14,
      paddingHorizontal: t.spacing.lg,
    },
    navTitle: { fontSize: 15, fontFamily: brandFonts.h700, color: t.colors.text },
    widgetNote: { fontSize: 12, fontFamily: brandFonts.body600, color: t.colors.textFaint, marginTop: 6, paddingHorizontal: 4 },
    navSub: {
      fontSize: 12,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      marginTop: 2,
    },
    navBadge: {
      minWidth: 24,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.accentSoft,
      alignItems: "center",
    },
    navBadgeText: { fontSize: 12, fontFamily: brandFonts.h800, color: t.colors.accentText },

    // Card del plan Pro
    proCard: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.accentDeep,
      borderRadius: t.radius.md,
      padding: t.spacing.lg,
      gap: 8,
    },
    proHead: { flexDirection: "row", alignItems: "center", gap: 8 },
    proTitle: { fontSize: t.fontSize.card, fontFamily: brandFonts.h800, color: t.colors.text, flex: 1 },
    proBadge: {
      backgroundColor: t.colors.accentSoft,
      borderRadius: t.radius.pill,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    proBadgeText: { fontSize: 11, fontFamily: brandFonts.h800, letterSpacing: 0.5, color: t.colors.accentText },
    proText: { fontSize: t.fontSize.meta, fontFamily: brandFonts.body, color: t.colors.textSoft, lineHeight: 18 },
    proBtn: {
      marginTop: 4,
      height: 46,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.accent,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.accentDeep,
      alignItems: "center",
      justifyContent: "center",
    },
    proBtnPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 1 },
    proBtnText: { fontSize: 15, fontFamily: brandFonts.h800, color: t.colors.onAccent },

    section: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      color: t.colors.textFaint,
      letterSpacing: 0.6,
      marginTop: t.spacing.lg,
      marginBottom: t.spacing.sm,
    },

    // Segmented tema
    seg: { flexDirection: "row", gap: 6, backgroundColor: t.colors.surface2, borderRadius: t.radius.md, padding: 4 },
    segBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 10,
      borderRadius: t.radius.sm,
    },
    segBtnOn: {
      backgroundColor: t.colors.accent,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.accentDeep,
    },
    segText: { fontSize: 14, fontFamily: brandFonts.h700, color: t.colors.textSoft },
    segTextOn: { color: t.colors.onAccent },

    // Selector de acento (swatches). El seleccionado gana un aro exterior.
    swatchRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    swatchWrap: {
      padding: 3,
      borderRadius: 22,
      borderWidth: 2,
      borderColor: "transparent",
    },
    swatchWrapOn: { borderColor: t.colors.text },
    swatch: {
      width: 32,
      height: 32,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: "rgba(0,0,0,0.12)",
    },

    card: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.md,
      overflow: "hidden",
    },
    rowLead: { flexDirection: "row", alignItems: "center", gap: t.spacing.md, flex: 1, minWidth: 0 },
    rowLabel: { fontSize: t.fontSize.card, fontFamily: brandFonts.body600, color: t.colors.text, flexShrink: 1 },
    rowHint: {
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      marginTop: 2,
      lineHeight: 17,
    },
    actionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 14,
      paddingHorizontal: t.spacing.lg,
    },
    divider: { height: 1, backgroundColor: t.colors.border, marginLeft: t.spacing.lg },

    // Switch (mismo look que CreateSheet)
    switch: {
      width: 50,
      height: 30,
      borderRadius: 15,
      backgroundColor: t.colors.border,
      justifyContent: "center",
    },
    switchOn: { backgroundColor: t.colors.accent },
    knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: brand.white, marginLeft: 3 },
    knobOn: { marginLeft: 23 },

    version: {
      textAlign: "center",
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.body600,
      color: t.colors.textFaint,
      marginTop: t.spacing.xl,
    },
  });
