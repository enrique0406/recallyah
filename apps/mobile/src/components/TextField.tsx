import { useMemo, useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { useTheme, type Theme } from "../theme/useTheme";
import { brandFonts } from "../theme/fonts";

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: boolean;
}

// Campo de texto con etiqueta + input, espejo de los inputs de la web
// (fondo neutro, borde fino; al enfocar el borde toma el acento y el fondo
// pasa a blanco). En error el borde vira a rojo.
export function TextField({
  label,
  error = false,
  style,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={t.colors.textFaint}
        selectionColor={t.colors.accent}
        style={[
          styles.input,
          focused && styles.inputFocused,
          error && styles.inputError,
          style,
        ]}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...rest}
      />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: {
      gap: t.spacing.sm,
    },
    label: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body600,
      color: t.colors.textSoft,
    },
    input: {
      height: 50,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.surface2,
      paddingHorizontal: 14,
      fontSize: t.fontSize.card,
      color: t.colors.text,
    },
    inputFocused: {
      borderColor: t.colors.accent,
      backgroundColor: t.colors.surface,
    },
    inputError: {
      borderColor: t.colors.danger,
    },
  });
