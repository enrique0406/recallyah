import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AlarmClock } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { BottomSheet } from "../../shell/BottomSheet";
import { openExactAlarmSettings } from "../../../modules/exact-alarm";

// Se muestra cuando el usuario pone su PRIMER recordatorio y el permiso de alarma
// exacta no está concedido (Android 13+ lo trae denegado por defecto).
//
// Por qué esta pantalla existe: Android NO deja pedir este permiso con un diálogo
// del sistema. La única vía es mandar al usuario a Ajustes. Y si lo mandamos ahí sin
// explicar nada, lo que ve es una pantalla llamada "Alarmas y recordatorios" que no
// pidió y que no entiende — y la cierra.
//
// El copy habla de CONSECUENCIAS, no de permisos: al usuario no le importa
// SCHEDULE_EXACT_ALARM, le importa que el recordatorio de las 7:00 llegue a las 7:00.
export function ExactAlarmSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);

  const abrir = () => {
    void openExactAlarmSettings();
    // Cerramos ya: el usuario se va a Ajustes (otra app). Al volver, useExactAlarm
    // reconsulta el permiso solo y RemindersSync reprograma lo que haga falta.
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.wrap}>
        <View style={styles.icon}>
          <AlarmClock size={28} color={t.colors.accentText} />
        </View>

        <Text style={styles.title}>{tr("assistant.alarmaExacta.titulo")}</Text>

        <Text style={styles.body}>{tr("assistant.alarmaExacta.cuerpo")}</Text>

        <Text style={styles.hint}>
          {tr("assistant.alarmaExacta.hintPre")}{" "}
          <Text style={styles.hintStrong}>{tr("assistant.alarmaExacta.hintFuerte")}</Text>{" "}
          {tr("assistant.alarmaExacta.hintPost")}
        </Text>

        <Pressable style={styles.primary} onPress={abrir} accessibilityRole="button">
          <Text style={styles.primaryText}>{tr("ajustes.dialogos.irAAjustes")}</Text>
        </Pressable>

        {/* Se puede seguir sin conceder: el recordatorio igual se programa, solo que
            el sistema decide cuándo mostrarlo. No bloqueamos al usuario por esto. */}
        <Pressable style={styles.ghost} onPress={onClose} accessibilityRole="button">
          <Text style={styles.ghostText}>{tr("store.recompensaDiaria.ahoraNo")}</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { padding: t.spacing.xl, gap: t.spacing.md, alignItems: "center" },
    icon: {
      width: 56,
      height: 56,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: t.spacing.xs,
    },
    title: {
      fontSize: 20,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      textAlign: "center",
      lineHeight: 27,
    },
    body: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
      textAlign: "center",
      lineHeight: 21,
    },
    hint: {
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      textAlign: "center",
      lineHeight: 19,
    },
    hintStrong: { fontFamily: brandFonts.h700, color: t.colors.textSoft },
    primary: {
      alignSelf: "stretch",
      height: 50,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.accent,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.accentDeep,
      alignItems: "center",
      justifyContent: "center",
      marginTop: t.spacing.sm,
    },
    primaryText: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h700,
      color: t.colors.onAccent,
    },
    ghost: { paddingVertical: t.spacing.md },
    ghostText: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.h700,
      color: t.colors.textFaint,
    },
  });
