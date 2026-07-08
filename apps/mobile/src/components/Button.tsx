import { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
} from "react-native";
import { useTheme, type Theme } from "../theme/useTheme";
import { brand } from "../theme/theme";
import { brandFonts } from "../theme/fonts";

type Variant = "primary" | "ghost";

interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  title: string;
  variant?: Variant;
  loading?: boolean;
}

// Botón base con el look de la web (.btn-primary / .btn-ghost). Primary = relleno
// de acento sobre texto claro; ghost = superficie neutra para acciones secundarias.
export function Button({
  title,
  variant = "primary",
  loading = false,
  disabled,
  ...rest
}: ButtonProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const isPrimary = variant === "primary";
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        isPrimary ? styles.primary : styles.ghost,
        pressed && !isDisabled && (isPrimary ? styles.primaryPressed : styles.ghostPressed),
        isDisabled && styles.disabled,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? brand.tinta : t.colors.textSoft} />
      ) : (
        <Text style={[styles.label, isPrimary ? styles.labelPrimary : styles.labelGhost]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    base: {
      height: 52,
      borderRadius: t.radius.lg,
      paddingHorizontal: t.spacing.lg,
      alignItems: "center",
      justifyContent: "center",
    },
    // Sticker del login: relleno dorado + "labio" doradoDeep abajo (profundidad
    // 3D). Al presionar baja 2px y el labio se afina → se siente físico.
    primary: {
      backgroundColor: brand.dorado,
      borderBottomWidth: 4,
      borderBottomColor: brand.doradoDeep,
    },
    primaryPressed: {
      transform: [{ translateY: 2 }],
      borderBottomWidth: 2,
    },
    ghost: {
      backgroundColor: t.colors.surface2,
    },
    ghostPressed: {
      backgroundColor: t.colors.accentSoft,
    },
    disabled: {
      opacity: 0.45,
    },
    label: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h700,
    },
    labelPrimary: {
      color: brand.tinta,
    },
    labelGhost: {
      color: t.colors.textSoft,
    },
  });
