import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { BottomSheet } from "../../shell/BottomSheet";
import { useLanguage } from "../../i18n/LanguageProvider";
import { SUPPORTED_LANGUAGES, LANGUAGE_LABELS } from "../../i18n/config";

// Hoja de idioma: mismo espíritu que TagOptionsSheet/ItemOptionsSheet (lista de
// opciones en una hoja), acá con los chips que antes vivían sueltos en Ajustes.
export function LanguageSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { language, setLanguage, isManual, followDevice } = useLanguage();

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text style={styles.title}>{tr("ajustes.idioma.titulo")}</Text>
      <View style={styles.chips}>
        {SUPPORTED_LANGUAGES.map((lang) => {
          const on = language === lang;
          return (
            <Pressable
              key={lang}
              onPress={() => setLanguage(lang)}
              accessibilityRole="button"
              accessibilityLabel={LANGUAGE_LABELS[lang]}
              accessibilityState={{ selected: on }}
              style={[styles.chip, on && styles.chipOn]}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>
                {LANGUAGE_LABELS[lang]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {isManual ? (
        <Pressable onPress={followDevice} hitSlop={4}>
          <Text style={styles.link}>{tr("ajustes.idioma.usarDelSistema")}</Text>
        </Pressable>
      ) : (
        <Text style={styles.hint}>{tr("ajustes.idioma.automatico")}</Text>
      )}
    </BottomSheet>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    title: { fontSize: 17, fontFamily: brandFonts.h800, color: t.colors.text, marginBottom: 14 },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    chip: {
      backgroundColor: t.colors.surface2,
      borderRadius: t.radius.pill,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    chipOn: {
      backgroundColor: t.colors.accent,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.accentDeep,
    },
    chipText: { fontSize: 14, fontFamily: brandFonts.h700, color: t.colors.textSoft },
    chipTextOn: { color: t.colors.onAccent },
    hint: {
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      marginTop: 14,
    },
    link: {
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body600,
      color: t.colors.accentText,
      marginTop: 14,
    },
  });
